import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  CHAT_MODEL, STT_MODEL, TTS_MODEL, PROTOCOL_VERSION, MAX_AUDIO_BYTES, MAX_CHUNK_BYTES,
  MAX_TEXT_LENGTH, MAX_RESPONSE_LENGTH, clientMessageSchema,
  type AudioFormat, type ServerMessage, type Language,
} from './protocol.js';
import { VoiceConfigurationError, type ConversationMessage, type VoiceProvider, type InterviewSpeaker } from './openrouter.js';
import { SpeechSegments } from './speech-segments.js';

const panelSchema = z.object({ panel: z.array(z.object({
  name: z.string().trim().min(1).max(100),
  role: z.string().max(200).default('interviewer'),
  style: z.string().max(200).default('professional'),
  speaksFirst: z.boolean().default(false),
  reveal: z.string().max(200).default('only if asked'),
  seat: z.string().max(100).nullable().optional(),
})).min(1).max(3) });
type PanelMember = z.infer<typeof panelSchema>['panel'][number] & { index: number };

function readPanel(context: string): PanelMember[] {
  try {
    const parsed = panelSchema.safeParse(JSON.parse(context));
    if (!parsed.success) return [];
    const panel = parsed.data.panel.map((member, index) => ({ ...member, index }));
    const present = panel.filter(member => member.seat !== null);
    const first = Math.max(0, present.findIndex(member => member.speaksFirst));
    // Late arrivals get their own round after the initially seated panel has spoken.
    return [...present.slice(first), ...present.slice(0, first), ...panel.filter(member => member.seat === null)];
  } catch { return []; }
}

type ErrorCode = Extract<ServerMessage, { type: 'error' }>['code'];
type Turn = {
  id: string;
  controller: AbortController;
  timer: ReturnType<typeof setTimeout>;
  upload?: { format: AudioFormat; chunks: Buffer[]; bytes: number };
};

export class VoiceSession {
  private active?: Turn;
  private history: ConversationMessage[] = [];
  private context?: string;
  private panel: PanelMember[] = [];
  private completedRounds = 0;
  private language: Language = 'en';
  private closed = false;

  constructor(
    private readonly provider: VoiceProvider,
    private readonly send: (message: ServerMessage) => Promise<void>,
    private readonly timeoutMs = 120_000,
  ) {}

  ready() {
    this.notify({
      type: 'session.ready', sessionId: randomUUID(), protocolVersion: PROTOCOL_VERSION,
      models: { transcription: STT_MODEL, response: CHAT_MODEL, speech: TTS_MODEL },
      audioFormats: ['wav', 'mp3'], maxAudioBytes: MAX_AUDIO_BYTES, maxChunkBytes: MAX_CHUNK_BYTES,
    });
  }

  private notify(message: ServerMessage) {
    if (!this.closed) void this.send(message).catch(() => this.close());
  }

  private error(code: ErrorCode, message: string, requestId?: string) {
    this.notify({ type: 'error', code, message, ...(requestId ? { requestId } : {}) });
  }

  receive(raw: string) {
    if (this.closed) return;
    let value: unknown;
    try { value = JSON.parse(raw); } catch {
      this.error('INVALID_MESSAGE', 'Expected a JSON protocol message.');
      return;
    }
    const parsed = clientMessageSchema.safeParse(value);
    if (!parsed.success) {
      this.error('INVALID_MESSAGE', 'Message does not match the voice API schema.');
      return;
    }
    const message = parsed.data;
    if (message.type === 'session.configure') {
      if (this.active) {
        this.error('BUSY', 'Finish or cancel the current request before changing the scenario.');
        return;
      }
      this.context = message.context;
      this.panel = readPanel(message.context);
      this.completedRounds = 0;
      this.language = message.language ?? 'en';
      this.history = [];
      this.notify({ type: 'session.configured' });
      return;
    }
    if (message.type === 'session.reset') {
      this.cancel();
      this.history = [];
      this.context = undefined;
      this.panel = [];
      this.completedRounds = 0;
      this.language = 'en';
      this.notify({ type: 'session.reset' });
      return;
    }
    if (message.type === 'response.cancel') {
      if (this.active?.id === message.requestId) this.cancel();
      else this.error('INVALID_STATE', 'No matching active request.', message.requestId);
      return;
    }
    if (message.type === 'audio.start' || message.type === 'text.input') {
      if (this.active) {
        this.error('BUSY', 'Cancel or finish the current request first.', message.requestId);
        return;
      }
      const turn = this.start(message.requestId);
      if (message.type === 'audio.start') {
        turn.upload = { format: message.format, chunks: [], bytes: 0 };
        this.notify({ type: 'audio.accepted', requestId: turn.id });
      } else {
        void this.run(turn, message.text);
      }
      return;
    }
    const turn = this.active;
    if (!turn?.upload || turn.id !== message.requestId) {
      this.error('INVALID_STATE', 'Start an audio upload with this requestId first.', message.requestId);
      return;
    }
    if (message.type === 'audio.chunk') {
      const chunk = Buffer.from(message.data, 'base64');
      if (turn.upload.bytes + chunk.length > MAX_AUDIO_BYTES || turn.upload.chunks.length >= 4096) {
        this.finish(turn);
        this.error('AUDIO_TOO_LARGE', `Audio must not exceed ${MAX_AUDIO_BYTES} bytes or 4096 chunks.`, turn.id);
        return;
      }
      turn.upload.chunks.push(chunk);
      turn.upload.bytes += chunk.length;
      return;
    }
    const { format, chunks } = turn.upload;
    const audio = Buffer.concat(chunks);
    turn.upload = undefined;
    if (!isAudio(audio, format)) {
      this.finish(turn);
      this.error('INVALID_AUDIO', 'Send a complete WAV or MP3 recording matching the declared format.', turn.id);
      return;
    }
    void this.run(turn, { audio, format });
  }

  private start(id: string): Turn {
    const controller = new AbortController();
    const turn: Turn = {
      id, controller,
      timer: setTimeout(() => {
        if (this.active !== turn) return;
        this.finish(turn);
        this.error('TIMEOUT', 'The voice request timed out. Please try again.', id);
      }, this.timeoutMs),
    };
    turn.timer.unref();
    this.active = turn;
    return turn;
  }

  private finish(turn: Turn) {
    clearTimeout(turn.timer);
    turn.controller.abort();
    turn.upload = undefined;
    if (this.active === turn) this.active = undefined;
  }

  private cancel() {
    if (!this.active) return;
    const turn = this.active;
    this.finish(turn);
    this.notify({ type: 'response.cancelled', requestId: turn.id });
  }

  close() {
    this.closed = true;
    if (this.active) this.finish(this.active);
    this.history = [];
    this.context = undefined;
    this.panel = [];
    this.completedRounds = 0;
    this.language = 'en';
  }

  private async run(turn: Turn, input: string | { audio: Buffer; format: AudioFormat }) {
    const signal = turn.controller.signal;
    const emit = async (message: ServerMessage) => {
      signal.throwIfAborted();
      await this.send(message);
      signal.throwIfAborted();
    };
    let speechQueue = Promise.resolve();
    let speechFailure = false;
    try {
      let transcript = typeof input === 'string' ? input : '';
      if (typeof input !== 'string') {
        for await (const delta of this.provider.transcribe(input.audio, input.format, signal, this.language)) {
          signal.throwIfAborted();
          transcript += delta;
          if (transcript.length > MAX_TEXT_LENGTH) throw new Error('Transcript is too long.');
          await emit({ type: 'transcript.delta', requestId: turn.id, delta });
        }
      }
      transcript = transcript.trim();
      if (!transcript) {
        this.finish(turn);
        this.error('INVALID_AUDIO', 'No intelligible speech was detected. Please record another answer.', turn.id);
        return;
      }
      await emit({ type: 'transcript.done', requestId: turn.id, text: transcript });
      const conversation: ConversationMessage[] = [...this.history, { role: 'user', content: transcript }];
      const member = this.panel[this.completedRounds % this.panel.length];
      const speaker: InterviewSpeaker | undefined = member ? {
        index: member.index, name: member.name, role: member.role, style: member.style, reveal: member.reveal,
        firstTurn: this.completedRounds < this.panel.length,
        arriving: member.seat === null && this.completedRounds < this.panel.length,
      } : undefined;
      await emit({
        type: 'response.start', requestId: turn.id,
        ...(member ? { speaker: {
          index: member.index, seat: member.seat,
          ...(member.reveal.startsWith('introduces self') ? { name: member.name } : {}),
        } } : {}),
      });
      let response = '';
      let segment = 0;
      const segments = new SpeechSegments();
      const enqueue = (text: string) => {
        const index = segment++;
        // Synthesis is serial to preserve spoken order, but runs alongside text generation.
        speechQueue = speechQueue.then(async () => {
          signal.throwIfAborted();
          await emit({ type: 'speech.start', requestId: turn.id, segment: index, text, mimeType: 'audio/mpeg' });
          let sequence = 0;
          for await (const chunk of this.provider.speak(text, signal)) {
            for (let offset = 0; offset < chunk.length; offset += MAX_CHUNK_BYTES) {
              await emit({
                type: 'speech.chunk', requestId: turn.id, segment: index, sequence: sequence++,
                data: Buffer.from(chunk.subarray(offset, offset + MAX_CHUNK_BYTES)).toString('base64'),
              });
            }
          }
          if (!sequence) throw new Error('Empty speech stream.');
          await emit({ type: 'speech.end', requestId: turn.id, segment: index });
        }).catch(() => {
          if (!signal.aborted) {
            speechFailure = true;
            turn.controller.abort();
          }
        });
      };
      for await (const delta of this.provider.respond(conversation, signal, this.context, this.language, speaker)) {
        signal.throwIfAborted();
        response += delta;
        if (response.length > MAX_RESPONSE_LENGTH) throw new Error('Response is too long.');
        await emit({ type: 'response.delta', requestId: turn.id, delta });
        for (const text of segments.push(delta)) enqueue(text);
      }
      if (!response.trim()) throw new Error('Empty model response.');
      for (const text of segments.push('', true)) enqueue(text);
      await emit({ type: 'response.text.done', requestId: turn.id, text: response });
      await speechQueue;
      signal.throwIfAborted();
      // Store only completed text turns, never recordings, reasoning, or interrupted replies.
      this.history = [...conversation, {
        role: 'assistant' as const, content: response, ...(speaker ? { speaker: speaker.name } : {}),
      }].slice(-20);
      this.completedRounds++;
      this.finish(turn);
      this.notify({ type: 'response.done', requestId: turn.id });
    } catch (error) {
      if (this.active === turn) {
        const report = !signal.aborted || speechFailure;
        this.finish(turn);
        if (error instanceof VoiceConfigurationError) this.error('NOT_CONFIGURED', error.message, turn.id);
        else if (report) this.error('UPSTREAM_ERROR', 'OpenRouter could not complete this request. Check model availability, credentials, and rate limits.', turn.id);
      }
      await speechQueue;
    }
  }
}

function isAudio(data: Buffer, format: AudioFormat): boolean {
  if (format === 'wav') {
    return data.length >= 44 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WAVE';
  }
  return data.length >= 4 && (data.toString('ascii', 0, 3) === 'ID3' || (data[0] === 0xff && (data[1]! & 0xe0) === 0xe0));
}
