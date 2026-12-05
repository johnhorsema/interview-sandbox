import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import type { AddressInfo } from 'node:net';
import { WebSocket as NodeWebSocket } from 'ws';
import { createVoiceServer } from '../src/server.js';
import { VoiceSession } from '../src/session.js';
import { readConfig } from '../src/config.js';
import { SpeechSegments } from '../src/speech-segments.js';
import { CHAT_MODEL, STT_MODEL, TTS_MODEL, PROTOCOL_VERSION, MAX_AUDIO_BYTES, MAX_CHUNK_BYTES, serverMessageSchema, clientMessageSchema } from '../src/protocol.js';
import type { AudioFormat, ServerMessage, Language } from '../src/protocol.js';
import type { VoiceProvider, ConversationMessage, InterviewSpeaker } from '../src/openrouter.js';
import { InterviewClient, encodeWav, encodeBase64, decodeBase64 } from '../packages/client/src/index.js';

class FakeProvider implements VoiceProvider {
  audio?: Buffer;
  format?: AudioFormat;
  histories: ConversationMessage[][] = [];
  contexts: (string | undefined)[] = [];
  spoken: string[] = [];
  transcriptLanguages: (Language | undefined)[] = [];
  responseLanguages: (Language | undefined)[] = [];
  speakers: (InterviewSpeaker | undefined)[] = [];
  async *transcribe(audio: Buffer, format: AudioFormat, _signal: AbortSignal, language?: Language): AsyncIterable<string> {
    this.transcriptLanguages.push(language);
    this.audio = audio;
    this.format = format;
    yield 'I build ';
    yield 'reliable systems.';
  }
  async *respond(history: ConversationMessage[], _signal: AbortSignal, context?: string, language?: Language, speaker?: InterviewSpeaker): AsyncIterable<string> {
    this.speakers.push(speaker);
    this.responseLanguages.push(language);
    this.histories.push(history);
    this.contexts.push(context);
    yield 'Thank you. ';
    await delay(10);
    yield 'Tell me about a challenge.';
  }
  async *speak(text: string, _signal: AbortSignal): AsyncIterable<Uint8Array> {
    this.spoken.push(text);
    yield Uint8Array.of(73, 68, 51);
    yield Uint8Array.of(4, 5);
  }
}

async function setup(t: TestContext, provider = new FakeProvider(), timeoutMs = 1000) {
  const app = createVoiceServer(provider, { turnTimeoutMs: timeoutMs, allowedOrigins: ['http://localhost:5173'] });
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  const base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  const events: ServerMessage[] = [];
  const client = new InterviewClient(base, { onEvent: event => { events.push(serverMessageSchema.parse(event)); } });
  t.after(async () => { client.close(); await app.close(); });
  await client.connect();
  const terminal = (id: string) => client.waitFor(event =>
    'requestId' in event && event.requestId === id && ['response.done', 'error', 'response.cancelled'].includes(event.type),
  { timeoutMs: 2000 });
  return { client, provider, events, base, terminal };
}

test('generated client streams WAV input, transcripts, text, and ordered MP3 chunks', async t => {
  const { client, provider, events, terminal } = await setup(t);
  const audio = encodeWav(new Float32Array(32_000), 16_000);
  const done = terminal('voice-1');
  await client.sendAudio(audio, 'wav', { requestId: 'voice-1' });
  assert.equal((await done).type, 'response.done');
  assert.deepEqual(provider.audio, Buffer.from(audio));
  assert.equal(provider.format, 'wav');
  assert.deepEqual(provider.spoken, ['Thank you.', 'Tell me about a challenge.']);
  const transcript = events.filter(event => event.type === 'transcript.delta').map(event => event.delta).join('');
  assert.equal(transcript, 'I build reliable systems.');
  assert.equal(provider.histories[0]?.[0]?.content, transcript);
  const chunks = events.filter(event => event.type === 'speech.chunk');
  assert.deepEqual(chunks.map(event => [event.segment, event.sequence]), [[0, 0], [0, 1], [1, 0], [1, 1]]);
  assert.deepEqual(Buffer.concat(chunks.filter(event => event.segment === 0).map(event => decodeBase64(event.data))), Buffer.from([73, 68, 51, 4, 5]));
  assert.ok(events.findIndex(event => event.type === 'speech.chunk') < events.findIndex(event => event.type === 'response.text.done'));
  assert.equal(events.at(-1)?.type, 'response.done');
});

test('session advertises separate transcription, response, and speech models', async t => {
  const { events } = await setup(t);
  const ready = events.find(event => event.type === 'session.ready');
  assert.equal(ready?.protocolVersion, '2');
  assert.deepEqual(ready?.models, { transcription: STT_MODEL, response: CHAT_MODEL, speech: TTS_MODEL });
  assert.equal(ready?.models.transcription, 'fish-audio/transcribe-2-pro:free');
});

for (const size of [1, 2, 3]) {
  test(`${size}-person panels select exactly one interviewer per round, independent of history pruning`, async t => {
    const { client, provider, events, terminal } = await setup(t);
    const panel = Array.from({ length: size }, (_, index) => ({
      name: `Person ${index}`, role: `Role ${index}`, style: 'warm nudging',
      speaksFirst: index === size - 1, seat: ['on the left', 'in the middle', 'on the right'][index],
      reveal: index === size - 1 ? 'introduces self when first speaking' : 'only if asked',
    }));
    const configured = client.waitFor(event => event.type === 'session.configured');
    client.configureSession({ context: JSON.stringify({ panel }) });
    await configured;
    for (let round = 0; round < 12; round++) {
      const requestId = `round-${round}`;
      const done = terminal(requestId);
      if (round === 1) await client.sendAudio(encodeWav(new Float32Array(100), 16000), 'wav', { requestId });
      else client.sendText({ requestId, text: 'My answer.' });
      assert.equal((await done).type, 'response.done');
      const index = (size - 1 + round) % size;
      assert.equal(provider.speakers.length, round + 1, 'One provider response per round.');
      assert.equal(provider.speakers.at(-1)?.index, index);
      assert.equal(provider.speakers.at(-1)?.name, panel[index]!.name);
      assert.equal(provider.speakers.at(-1)?.firstTurn, round < size);
      const starts = events.filter((event): event is Extract<ServerMessage, { type: 'response.start' }> => event.type === 'response.start' && event.requestId === requestId);
      assert.equal(starts.length, 1);
      assert.equal(starts[0]?.speaker?.index, index);
      assert.equal(starts[0]?.speaker?.name, index === size - 1 ? panel[index]!.name : undefined);
      assert.ok(events.indexOf(starts[0]!) < events.findIndex(event => event.type === 'response.delta' && event.requestId === requestId));
    }
    assert.equal(provider.histories.at(-1)?.length, 21);
    assert.ok(provider.histories.at(-1)?.filter(message => message.role === 'assistant').every(message => message.speaker));
  });
}

test('late panel members wait for their own round and join only once', async t => {
  const { client, provider, terminal } = await setup(t);
  const configured = client.waitFor(event => event.type === 'session.configured');
  client.configureSession({ context: JSON.stringify({ panel: [
    { name: 'Marcus', seat: 'on the left' },
    { name: 'Priya', seat: 'on the right', speaksFirst: true },
    { name: 'Helen', seat: null, reveal: 'arrives mid-way (dial)' },
  ] }) });
  await configured;
  for (let round = 0; round < 6; round++) {
    const done = terminal(`late-${round}`);
    client.sendText({ requestId: `late-${round}`, text: 'Answer' });
    await done;
  }
  assert.deepEqual(provider.speakers.map(speaker => speaker?.name), ['Priya', 'Marcus', 'Helen', 'Priya', 'Marcus', 'Helen']);
  assert.deepEqual(provider.speakers.map(speaker => speaker?.arriving), [false, false, true, false, false, false]);
});

test('failed, silent, and cancelled rounds do not skip speakers; configure and reset clear rotation', async t => {
  const { client, provider, terminal } = await setup(t);
  const context = JSON.stringify({ panel: [{ name: 'Marcus' }, { name: 'Priya', speaksFirst: true }] });
  const configure = async () => {
    const configured = client.waitFor(event => event.type === 'session.configured');
    client.configureSession({ context });
    await configured;
  };
  await configure();
  provider.transcribe = async function* () { yield '  '; };
  const silent = terminal('silent');
  await client.sendAudio(encodeWav(new Float32Array(100), 16000), 'wav', { requestId: 'silent' });
  assert.equal((await silent as Extract<ServerMessage, { type: 'error' }>).code, 'INVALID_AUDIO');
  assert.equal(provider.speakers.length, 0);
  provider.speak = async function* () { throw new Error('Failed synthesis'); };
  const failed = terminal('failed');
  client.sendText({ requestId: 'failed', text: 'Hello' });
  assert.equal((await failed).type, 'error');
  provider.speak = FakeProvider.prototype.speak;
  provider.respond = async function* (history, signal, scene, language, speaker) {
    this.speakers.push(speaker);
    yield 'Waiting';
    await delay(60_000, undefined, { signal });
  };
  const started = client.waitFor(event => event.type === 'response.delta' && event.requestId === 'cancel');
  client.sendText({ requestId: 'cancel', text: 'Hello' });
  await started;
  const cancelled = terminal('cancel');
  client.cancel({ requestId: 'cancel' });
  assert.equal((await cancelled).type, 'response.cancelled');
  provider.respond = FakeProvider.prototype.respond;
  for (const requestId of ['retry', 'next']) {
    const done = terminal(requestId);
    client.sendText({ requestId, text: 'Hello' });
    await done;
  }
  assert.deepEqual(provider.speakers.map(speaker => speaker?.name), ['Priya', 'Priya', 'Priya', 'Marcus']);
  await configure();
  const fresh = terminal('fresh');
  client.sendText({ requestId: 'fresh', text: 'Hello' });
  await fresh;
  assert.equal(provider.speakers.at(-1)?.name, 'Priya');
  assert.equal(provider.speakers.at(-1)?.firstTurn, true);
  const reset = client.waitFor(event => event.type === 'session.reset');
  client.resetSession();
  await reset;
  const unconfigured = terminal('unconfigured');
  client.sendText({ requestId: 'unconfigured', text: 'Hello' });
  await unconfigured;
  assert.equal(provider.speakers.at(-1), undefined);
});

test('text turns retain conversation, and generated reset clears it', async t => {
  const { client, provider, terminal } = await setup(t);
  for (const id of ['first', 'second']) {
    const done = terminal(id);
    client.sendText({ requestId: id, text: id });
    assert.equal((await done).type, 'response.done');
  }
  assert.equal(provider.histories[1]?.length, 3);
  const reset = client.waitFor(event => event.type === 'session.reset');
  client.resetSession();
  await reset;
  const done = terminal('third');
  client.sendText({ requestId: 'third', text: 'third' });
  await done;
  assert.deepEqual(provider.histories[2], [{ role: 'user', content: 'third' }]);
});

test('cancellation aborts upstream work, suppresses stale output, and permits another turn', async t => {
  const provider = new FakeProvider();
  let aborted = false;
  provider.respond = async function* (history, signal) {
    if (history.at(-1)?.content !== 'wait') { yield 'New answer.'; return; }
    yield 'Waiting';
    try { await delay(60_000, undefined, { signal }); } finally { aborted = signal.aborted; }
    yield 'stale';
  };
  const { client, events, terminal } = await setup(t, provider);
  const firstDelta = client.waitFor(event => event.type === 'response.delta');
  client.sendText({ requestId: 'cancel-me', text: 'wait' });
  await firstDelta;
  const done = terminal('cancel-me');
  client.cancel({ requestId: 'cancel-me' });
  assert.equal((await done).type, 'response.cancelled');
  const next = terminal('next');
  client.sendText({ requestId: 'next', text: 'go' });
  assert.equal((await next).type, 'response.done');
  assert.equal(aborted, true);
  assert.equal(events.some(event => event.type === 'response.delta' && event.delta === 'stale'), false);
  assert.equal(events.some(event => event.type === 'response.done' && event.requestId === 'cancel-me'), false);
});

test('busy requests cannot overwrite uploads; invalid recordings never reach the provider', async t => {
  const { client, terminal, provider } = await setup(t);
  const accepted = client.waitFor(event => event.type === 'audio.accepted');
  client.startAudio({ requestId: 'upload', format: 'wav' });
  await accepted;
  const busy = terminal('other');
  client.sendText({ requestId: 'other', text: 'interrupt' });
  assert.equal((await busy as Extract<ServerMessage, { type: 'error' }>).code, 'BUSY');
  const invalid = terminal('upload');
  client.appendAudio({ requestId: 'upload', data: encodeBase64(new Uint8Array([1, 2, 3])) });
  client.commitAudio({ requestId: 'upload' });
  assert.equal((await invalid as Extract<ServerMessage, { type: 'error' }>).code, 'INVALID_AUDIO');
  assert.equal(provider.audio, undefined);
});

test('idle uploads time out and release the session', async t => {
  const { client, terminal } = await setup(t, new FakeProvider(), 50);
  const done = terminal('timeout');
  client.startAudio({ requestId: 'timeout', format: 'mp3' });
  assert.equal((await done as Extract<ServerMessage, { type: 'error' }>).code, 'TIMEOUT');
  const next = terminal('retry');
  client.sendText({ requestId: 'retry', text: 'hello' });
  assert.equal((await next).type, 'response.done');
});

test('speech failures are sanitized and never report success or commit history', async t => {
  const provider = new FakeProvider();
  provider.speak = async function* () { throw new Error('secret-key-or-provider-body'); };
  const { client, terminal, events } = await setup(t, provider);
  const done = terminal('failed');
  client.sendText({ requestId: 'failed', text: 'hello' });
  assert.equal((await done as Extract<ServerMessage, { type: 'error' }>).code, 'UPSTREAM_ERROR');
  assert.equal(JSON.stringify(events).includes('secret-key-or-provider-body'), false);
  assert.equal(events.some(event => event.type === 'response.done'), false);
  provider.speak = FakeProvider.prototype.speak;
  const next = terminal('retry');
  client.sendText({ requestId: 'retry', text: 'again' });
  await next;
  assert.equal(provider.histories.at(-1)?.length, 1);
});

test('health, schema, CORS, and untrusted browser origin checks', async t => {
  const { client, base } = await setup(t);
  assert.deepEqual(await client.health(), { status: 'ok', protocolVersion: PROTOCOL_VERSION });
  const schema = await fetch(`${base}/api/schema`).then(response => response.json());
  assert.equal(schema.websocketPath, '/api/voice');
  assert.ok(schema.clientMessage.oneOf || schema.clientMessage.anyOf);
  const cors = await fetch(`${base}/health`, { headers: { Origin: 'http://localhost:5173' } });
  assert.equal(cors.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.equal((await fetch(`${base}/missing`)).status, 404);
  const ws = new NodeWebSocket(`${base.replace('http:', 'ws:')}/api/voice`, { origin: 'https://untrusted.example' });
  const [error] = await once(ws, 'error');
  assert.match(String(error), /403/);
  ws.terminate();
});

test('disconnect aborts pending provider work and rejects client event waiters', async t => {
  const provider = new FakeProvider();
  let aborted = false;
  provider.respond = async function* (_history, signal) {
    yield 'Waiting';
    try { await delay(60_000, undefined, { signal }); } finally { aborted = signal.aborted; }
  };
  const { client } = await setup(t, provider);
  const first = client.waitFor(event => event.type === 'response.delta');
  client.sendText({ requestId: 'disconnect', text: 'hello' });
  await first;
  const waiting = client.waitFor(event => event.type === 'response.done');
  const rejected = assert.rejects(waiting, /closed/);
  client.close();
  await rejected;
  for (let i = 0; !aborted && i < 50; i++) await delay(5);
  assert.equal(aborted, true);
});

test('aborting an upload before acceptance cancels the server turn', async t => {
  const { client, terminal } = await setup(t);
  const signal = new AbortController();
  const done = terminal('abort-upload');
  const upload = client.sendAudio(encodeWav(new Float32Array(100), 16000), 'wav', {
    requestId: 'abort-upload', signal: signal.signal,
  });
  signal.abort();
  await assert.rejects(upload, /cancelled/);
  assert.equal((await done).type, 'response.cancelled');
  const next = terminal('next');
  client.sendText({ requestId: 'next', text: 'hello' });
  assert.equal((await next).type, 'response.done');
});

test('schema rejects invalid base64, oversized chunks, unknown formats, and injected fields', () => {
  for (const input of [
    { type: 'audio.chunk', requestId: 'a', data: '!!!!' },
    { type: 'audio.chunk', requestId: 'a', data: 'A'.repeat(4 * MAX_CHUNK_BYTES) },
    { type: 'audio.start', requestId: 'a', format: 'webm' },
    { type: 'text.input', requestId: 'a', text: '   ' },
    { type: 'text.input', requestId: 'a', text: 'hi', apiKey: 'injected' },
  ]) assert.equal(clientMessageSchema.safeParse(input).success, false);
});

test('audio byte limit releases buffered upload data', () => {
  const events: ServerMessage[] = [];
  const session = new VoiceSession(new FakeProvider(), async event => { events.push(event); });
  const send = (message: unknown) => session.receive(JSON.stringify(message));
  send({ type: 'audio.start', requestId: 'limit', format: 'wav' });
  const data = Buffer.alloc(MAX_CHUNK_BYTES).toString('base64');
  for (let i = 0; i < Math.ceil(MAX_AUDIO_BYTES / MAX_CHUNK_BYTES); i++) send({ type: 'audio.chunk', requestId: 'limit', data });
  assert.equal(events.at(-1)?.type, 'error');
  assert.equal((events.at(-1) as Extract<ServerMessage, { type: 'error' }>).code, 'AUDIO_TOO_LARGE');
  send({ type: 'audio.start', requestId: 'new', format: 'mp3' });
  assert.equal(events.at(-1)?.type, 'audio.accepted');
  session.close();
});

test('server credentials prefer openrouter_key and fail fast without one', () => {
  assert.equal(readConfig({ openrouter_key: 'preferred', OPENROUTER_API_KEY: 'fallback' }).apiKey, 'preferred');
  assert.equal(readConfig({ OPENROUTER_API_KEY: 'fallback' }).apiKey, 'fallback');
  assert.throws(() => readConfig({}), /openrouter_key/);
});

test('root serves the supplied scene and local assets without exposing private files', async t => {
  const { base } = await setup(t);
  const root = await fetch(`${base}/`);
  assert.equal(root.status, 200);
  assert.match(root.headers.get('content-type')!, /text\/html/);
  const html = await root.text();
  assert.match(html, /Community Center/);
  assert.match(html, /mountInterview/);
  assert.doesNotMatch(html, /cdn\.jsdelivr/);
  for (const asset of ['/assets/interview.js', '/assets/recorder-worklet.js', '/vendor/three.min.js', '/vendor/GLTFLoader.js']) {
    const response = await fetch(base + asset);
    assert.equal(response.status, 200, asset);
    assert.match(response.headers.get('content-type')!, /javascript/);
    assert.ok((await response.text()).length > 0);
  }
  assert.equal((await fetch(`${base}/`, { method: 'HEAD' })).status, 200);
  assert.equal((await fetch(`${base}/`, { method: 'POST' })).status, 405);
  for (const path of ['/.env', '/src/config.ts', '/package.json', '/assets/../.env', '/assets/%2e%2e/.env']) {
    assert.equal((await fetch(base + path)).status, 404, path);
  }
});

test('generated scenario configuration persists beyond history pruning and resets cleanly', async t => {
  const { client, provider, terminal } = await setup(t);
  const configured = client.waitFor(event => event.type === 'session.configured');
  client.configureSession({ context: 'Senior designer at Example Studio; interviewer Priya.' });
  await configured;
  for (let i = 0; i < 12; i++) {
    const done = terminal(`context-${i}`);
    client.sendText({ requestId: `context-${i}`, text: `Answer ${i}` });
    await done;
  }
  assert.equal(provider.contexts.at(-1), 'Senior designer at Example Studio; interviewer Priya.');
  assert.equal(provider.histories.at(-1)?.length, 21);
  const reset = client.waitFor(event => event.type === 'session.reset');
  client.resetSession();
  await reset;
  const done = terminal('reset-context');
  client.sendText({ requestId: 'reset-context', text: 'Hello' });
  await done;
  assert.equal(provider.contexts.at(-1), undefined);
  assert.equal(provider.histories.at(-1)?.length, 1);
});

test('generated client configures both Chinese scripts for text and audio, with English reset and legacy defaults', async t => {
  const { client, provider, terminal } = await setup(t);
  for (const language of ['zh-Hant', 'zh-Hans', undefined] as const) {
    const configured = client.waitFor(event => event.type === 'session.configured');
    client.configureSession({ context: 'Interview scenario', ...(language ? { language } : {}) });
    await configured;
    const textDone = terminal('language-text');
    client.sendText({ requestId: 'language-text', text: '我的工作經驗 / 我的工作经验' });
    assert.equal((await textDone).type, 'response.done');
    const audioDone = terminal('language-audio');
    await client.sendAudio(encodeWav(new Float32Array(8000), 16000), 'wav', { requestId: 'language-audio' });
    assert.equal((await audioDone).type, 'response.done');
    assert.equal(provider.responseLanguages.at(-1), language ?? 'en');
    assert.equal(provider.transcriptLanguages.at(-1), language ?? 'en');
    assert.equal(provider.histories.at(-1)?.length, 3);
  }
  const configured = client.waitFor(event => event.type === 'session.configured');
  client.configureSession({ context: 'Another scenario', language: 'zh-Hant' });
  await configured;
  const reset = client.waitFor(event => event.type === 'session.reset');
  client.resetSession();
  await reset;
  const done = terminal('reset-language');
  client.sendText({ requestId: 'reset-language', text: 'Hello' });
  await done;
  assert.equal(provider.responseLanguages.at(-1), 'en');
  assert.equal(provider.contexts.at(-1), undefined);
  assert.equal(clientMessageSchema.safeParse({ type: 'session.configure', context: 'Scenario', language: 'zh-unknown' }).success, false);
});

test('Chinese punctuation splits without spaces and hard limits preserve Unicode characters', () => {
  const segments = new SpeechSegments();
  assert.deepEqual(segments.push('你好。請介紹自己！你有什麼經驗？下一'), ['你好。', '請介紹自己！', '你有什麼經驗？']);
  assert.deepEqual(segments.push('題：'), []);
  assert.deepEqual(segments.push('', true), ['下一題：']);
  const simplified = new SpeechSegments();
  assert.deepEqual(simplified.push('你好。请介绍自己！'), ['你好。', '请介绍自己！']);
  const long = '字'.repeat(399) + '𠮷' + '字'.repeat(450);
  const chunks = new SpeechSegments().push(long, true);
  assert.equal(chunks.join(''), long);
  assert.ok(chunks.every(chunk => !/[\uD800-\uDFFF]/u.test(chunk)));
});

test('audio helpers round-trip arbitrary bytes and produce valid PCM WAV headers', () => {
  const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256);
  assert.deepEqual(decodeBase64(encodeBase64(bytes)), bytes);
  const wav = encodeWav(Float32Array.of(-1, 0, 1), 16000);
  const view = new DataView(wav.buffer);
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(view.getUint32(40, true), 6);
  assert.equal(view.getInt16(44, true), -32768);
  assert.equal(view.getInt16(48, true), 32767);
});

test('speech segmentation preserves incomplete text and flushes the remainder', () => {
  const segments = new SpeechSegments();
  assert.deepEqual(segments.push('Hello'), []);
  assert.deepEqual(segments.push(' there. Next'), ['Hello there.']);
  assert.deepEqual(segments.push(' question'), []);
  assert.deepEqual(segments.push('', true), ['Next question']);
  assert.ok(new SpeechSegments().push('a'.repeat(900)).every(segment => segment.length <= 400));
});
