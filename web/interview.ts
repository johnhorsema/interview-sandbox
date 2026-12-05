import { InterviewClient, type ServerMessage } from '../packages/client/src/index.js';
import { MicrophoneRecorder } from './microphone.js';
import { SpeechPlayer } from './speech-player.js';
import { t, getLanguage } from './i18n.js';
export { t, getLanguage, initializeLanguage, setLanguage, formatPay, joinList, wrapText } from './i18n.js';

const serverErrors: Record<Extract<ServerMessage, { type: 'error' }>['code'], string> = {
  INVALID_MESSAGE: 'The request was invalid. Please reconnect and try again.',
  INVALID_STATE: 'The request was invalid. Please reconnect and try again.',
  BUSY: 'Finish or stop the current reply first.',
  AUDIO_TOO_LARGE: 'The recording is too large. Please record a shorter answer.',
  INVALID_AUDIO: 'No usable audio was received. Please record again or type your answer.',
  UPSTREAM_ERROR: 'OpenRouter could not complete this request. Check model availability, credentials, and rate limits.',
  NOT_CONFIGURED: 'Save openrouter_key in the server .env file and restart the server to enable AI interviews.',
  TIMEOUT: 'The voice request timed out. Please try again.',
};

function serverError(event: Extract<ServerMessage, { type: 'error' }>): string {
  return getLanguage() === 'en' ? event.message : t(serverErrors[event.code]);
}

type Phase = 'idle' | 'connecting' | 'ready' | 'permission' | 'recording' | 'stopping' | 'waiting';
type Turn = { id: string; user?: HTMLElement; reply: HTMLElement; abort: AbortController };

export function mountInterview(root: HTMLElement, context: string): () => void {
  const find = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const start = find<HTMLButtonElement>('voice-start');
  const record = find<HTMLButtonElement>('voice-record');
  const stop = find<HTMLButtonElement>('voice-stop');
  const sound = find<HTMLButtonElement>('voice-sound');
  const form = find<HTMLFormElement>('voice-form');
  const input = find<HTMLTextAreaElement>('voice-answer');
  const send = find<HTMLButtonElement>('voice-send');
  const status = find('voice-status');
  const error = find('voice-error');
  const log = find('voice-log');
  const timer = find('voice-timer');
  let phase: Phase = 'idle';
  let disposed = false;
  let client: InterviewClient | undefined;
  let turn: Turn | undefined;
  let recorder: MicrophoneRecorder | undefined;
  let audio: AudioContext | undefined;
  let interval: ReturnType<typeof setInterval> | undefined;
  let began = false;

  const audioContext = () => audio ??= new AudioContext();
  const player = new SpeechPlayer(audioContext, render, () => {
    showError('Speech playback failed. You can still read the reply and type an answer.');
  });

  function render() {
    if (disposed) return;
    start.hidden = phase !== 'idle' && phase !== 'connecting';
    start.disabled = phase === 'connecting';
    start.textContent = t(phase === 'connecting' ? 'Connecting…' : began ? 'Reconnect interview' : 'Begin interview');
    record.disabled = !['ready', 'recording'].includes(phase) || typeof AudioContext === 'undefined';
    record.textContent = t(phase === 'recording' ? 'Send recording' : phase === 'permission' ? 'Allow microphone…' : 'Record answer');
    record.setAttribute('aria-pressed', String(phase === 'recording'));
    stop.disabled = !turn && !recorder && !player.playing && phase !== 'permission';
    stop.textContent = t(recorder ? 'Discard recording' : 'Stop reply');
    input.disabled = phase !== 'ready';
    send.disabled = phase !== 'ready' || !input.value.trim();
    sound.disabled = typeof AudioContext === 'undefined';
    sound.textContent = t(player.enabled ? 'Sound on' : 'Sound off');
    sound.setAttribute('aria-pressed', String(player.enabled));
    status.textContent = t({
      idle: 'Begin when you are ready. No microphone access is requested until you record.',
      connecting: 'Connecting to the interview server…',
      ready: player.playing ? 'Interviewer speaking… You can stop the reply to answer.' : 'Your turn. Record an answer or type below.',
      permission: 'Waiting for microphone permission. You can cancel and type instead.',
      recording: 'Recording. Select Send recording when you finish (up to 90 seconds).',
      stopping: 'Preparing your recording…',
      waiting: player.playing ? 'Interviewer speaking…' : 'Interviewer is considering your answer…',
    }[phase]);
  }

  function showError(message: string) {
    if (disposed) return;
    error.textContent = t(message);
    error.hidden = false;
  }
  function clearError() { error.hidden = true; error.textContent = ''; }
  function scrollLog() { log.scrollTop = log.scrollHeight; }
  function line(speaker: string, text = '') {
    const item = document.createElement('div');
    item.className = 'voice-message';
    const label = document.createElement('b');
    label.textContent = t(speaker);
    const content = document.createElement('p');
    content.textContent = text;
    item.append(label, content);
    log.append(item);
    while (log.children.length > 40) log.firstElementChild?.remove();
    scrollLog();
    return content;
  }

  async function unlockAudio() {
    try { await audioContext().resume(); } catch {
      player.enabled = false;
      showError('Audio output is unavailable. Text replies will still work.');
    }
  }

  function stopRecordingLocally() {
    recorder?.cancel();
    recorder = undefined;
    clearInterval(interval);
    timer.textContent = '';
  }

  function interrupt() {
    stopRecordingLocally();
    if (turn) {
      const current = turn;
      turn = undefined;
      current.abort.abort();
      try { client?.cancel({ requestId: current.id }); } catch { /* Connection may have closed. */ }
      if (!current.reply.textContent) current.reply.textContent = t('Reply stopped.');
      current.reply.parentElement?.setAttribute('data-interrupted', 'true');
    }
    player.stop();
    if (!['idle', 'connecting'].includes(phase)) phase = 'ready';
    render();
  }

  function failTurn(message: string) {
    interrupt();
    showError(message);
  }

  function receive(event: ServerMessage) {
    if (disposed) return;
    if (event.type === 'error' && !event.requestId) { failTurn(serverError(event)); return; }
    if (!turn || !('requestId' in event) || event.requestId !== turn.id) return;
    if (event.type === 'transcript.delta' && turn.user) turn.user.textContent += event.delta;
    if (event.type === 'transcript.done' && turn.user) turn.user.textContent = event.text;
    if (event.type === 'response.start' && event.speaker) {
      const { index, name, seat } = event.speaker;
      const message = turn.reply.parentElement!;
      message.dataset.speaker = String(index);
      message.querySelector('b')!.textContent = `${t('Interviewer')} · ${name || (seat ? t(seat) : index + 1)}`;
    }
    if (event.type === 'response.delta') turn.reply.textContent += event.delta;
    if (event.type === 'response.text.done') turn.reply.textContent = event.text;
    if (event.type.startsWith('speech.')) player.receive(event);
    if (event.type === 'response.done') { turn = undefined; phase = 'ready'; render(); }
    if (event.type === 'response.cancelled') { turn = undefined; player.stop(); phase = 'ready'; render(); }
    if (event.type === 'error') {
      // The server already released this turn; do not send a second cancel.
      turn?.abort.abort();
      if (turn && !turn.reply.textContent) turn.reply.textContent = t('No reply was received.');
      turn = undefined;
      player.stop();
      phase = 'ready';
      showError(`${serverError(event)} ${t('You can try another answer.')}`);
      render();
    }
    scrollLog();
  }

  function newTurn(text?: string, opening = false): Turn {
    player.stop();
    clearError();
    const next = {
      id: crypto.randomUUID(),
      user: opening ? undefined : line('You', text),
      reply: line('Interviewer'),
      abort: new AbortController(),
    };
    turn = next;
    phase = 'waiting';
    render();
    return next;
  }

  function sendText(text: string, opening = false) {
    if (!client || phase !== 'ready') return;
    const next = newTurn(text, opening);
    try { client.sendText({ requestId: next.id, text }); }
    catch { failTurn('Could not send your answer. Reconnect to the interview server.'); }
  }

  start.onclick = async () => {
    if (phase !== 'idle') return;
    phase = 'connecting';
    clearError();
    render();
    await unlockAudio();
    if (disposed) return;
    const connection = new InterviewClient(location.origin, {
      onEvent: receive,
      onClose: () => {
        if (disposed || client !== connection) return;
        phase = 'idle';
        interrupt();
        showError('Connection closed. Reconnect to begin a new interview for this scene.');
      },
    });
    client = connection;
    try {
      await connection.connect();
      if (disposed) { connection.close(); return; }
      const configured = connection.waitFor(event => event.type === 'session.configured' || event.type === 'error', { timeoutMs: 10_000 });
      connection.configureSession({ context, language: getLanguage() });
      const result = await configured;
      if (disposed) return;
      if (result.type === 'error') throw new Error(result.message);
      began = true;
      root.querySelector('details')?.removeAttribute('open');
      phase = 'ready';
      log.replaceChildren();
      sendText(t('I am ready. Please introduce yourself as appropriate and ask the first interview question.'), true);
    } catch {
      if (disposed) return;
      client = undefined;
      connection.close();
      phase = 'idle';
      showError('Could not start the interview. Check that the server is running, then try again.');
      render();
    }
  };

  async function sendRecording() {
    if (!recorder || phase !== 'recording') return;
    const capture = recorder;
    phase = 'stopping';
    clearInterval(interval);
    render();
    try {
      const wav = await capture.stop();
      if (disposed || recorder !== capture) return;
      recorder = undefined;
      timer.textContent = '';
      const next = newTurn();
      try { await client!.sendAudio(wav, 'wav', { requestId: next.id, signal: next.abort.signal }); }
      catch { if (!disposed && turn === next) failTurn('Could not upload the recording. Please try again or type your answer.'); }
    } catch (failure) {
      if (disposed || recorder !== capture) return;
      stopRecordingLocally();
      phase = 'ready';
      showError(failure instanceof Error ? failure.message : 'Recording failed. Please try again.');
      render();
    }
  }

  record.onclick = async () => {
    if (phase === 'recording') { await sendRecording(); return; }
    if (phase !== 'ready') return;
    player.stop();
    clearError();
    phase = 'permission';
    render();
    await unlockAudio();
    if (disposed || phase !== 'permission') return;
    const capture = new MicrophoneRecorder(audioContext(), () => { void sendRecording(); });
    recorder = capture;
    render();
    try {
      await capture.start();
      if (disposed || recorder !== capture) { capture.cancel(); return; }
      phase = 'recording';
      const startedAt = Date.now();
      timer.textContent = '0:00';
      interval = setInterval(() => {
        const seconds = Math.floor((Date.now() - startedAt) / 1000);
        timer.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      }, 1000);
      render();
    } catch (failure) {
      if (disposed || recorder !== capture) return;
      stopRecordingLocally();
      phase = 'ready';
      showError(failure instanceof DOMException && failure.name === 'NotAllowedError'
        ? 'Microphone permission was denied. Allow it in browser settings, or type your answer below.'
        : 'Could not access your microphone. Check your input device, or type your answer below.');
      render();
    }
  };
  stop.onclick = interrupt;
  sound.onclick = async () => {
    player.enabled = !player.enabled;
    if (!player.enabled) player.stop();
    else await unlockAudio();
    render();
  };
  input.oninput = render;
  form.onsubmit = event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || phase !== 'ready') return;
    void unlockAudio();
    sendText(text);
    input.value = '';
    render();
  };
  input.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    }
  };
  const onHidden = () => {
    if (document.hidden && recorder) {
      interrupt();
      showError('Recording was discarded when you left this tab.');
    }
  };
  document.addEventListener('visibilitychange', onHidden);
  render();
  return () => {
    disposed = true;
    stopRecordingLocally();
    turn?.abort.abort();
    turn = undefined;
    player.stop();
    client?.close();
    if (audio && audio.state !== 'closed') void audio.close();
    document.removeEventListener('visibilitychange', onHidden);
  };
}
