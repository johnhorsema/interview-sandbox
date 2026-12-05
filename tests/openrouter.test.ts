import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OpenRouter, HTTPClient } from '@openrouter/sdk';
import { OpenRouterVoiceProvider, VoiceConfigurationError } from '../src/openrouter.js';
import { CHAT_MODEL, STT_MODEL, TTS_MODEL } from '../src/protocol.js';

async function collect<T>(iterable: AsyncIterable<T>): Promise<T[]> {
  const values: T[] = [];
  for await (const value of iterable) values.push(value);
  return values;
}

function event(delta: Record<string, unknown>, finishReason: string | null = null) {
  return `data: ${JSON.stringify({
    id: 'generation-test', created: 1, model: CHAT_MODEL, object: 'chat.completion.chunk',
    choices: [{ index: 0, delta, finish_reason: finishReason, logprobs: null }],
  })}\n\n`;
}

function sse(body: string) {
  // Split across both SSE boundaries and multi-byte UTF-8 characters.
  const bytes = new TextEncoder().encode(body);
  return new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.subarray(i, i + 7));
      controller.close();
    },
  }), { headers: { 'content-type': 'text/event-stream' } });
}

test('SDK uses Fish STT for WAV/MP3 and Nemotron only for streamed replies, excluding reasoning', async () => {
  const requests: Record<string, unknown>[] = [];
  const client = new OpenRouter({
    apiKey: 'test-key-not-real',
    httpClient: new HTTPClient({ fetcher: async input => {
      const request = input as Request;
      assert.equal(request.headers.get('authorization'), 'Bearer test-key-not-real');
      requests.push(await request.json());
      if (new URL(request.url).pathname === '/api/v1/audio/transcriptions') {
        return Response.json({ text: 'Héllo there.' });
      }
      assert.equal(new URL(request.url).pathname, '/api/v1/chat/completions');
      return sse(event({ reasoning: 'private reasoning' }) + event({ content: 'Héllo ' }) + event({ content: 'there.' }) + event({}, 'stop') + 'data: [DONE]\n\n');
    } }),
  });
  const provider = new OpenRouterVoiceProvider(client);
  const signal = new AbortController().signal;
  for (const format of ['wav', 'mp3'] as const) {
    assert.deepEqual(await collect(provider.transcribe(Buffer.from('audio'), format, signal)), ['Héllo there.']);
    assert.deepEqual(requests.at(-1), {
      model: STT_MODEL, input_audio: { data: Buffer.from('audio').toString('base64'), format },
      provider: { only: ['fish-audio'] },
    });
  }
  assert.equal((await collect(provider.respond([{ role: 'user', content: 'Hello' }], signal))).join(''), 'Héllo there.');
  assert.equal(requests.length, 3);
  assert.equal(requests[2]!.model, CHAT_MODEL);
  assert.equal(requests[2]!.stream, true);
  assert.deepEqual(requests[2]!.reasoning, { exclude: true });
});

for (const [language, script, sample, source] of [
  ['zh-Hant', 'Traditional Chinese', '請介紹你的工作經驗。 TypeScript, Héllo 𠮷', '请介绍你的工作经验。 TypeScript, Héllo 𠮷'],
  ['zh-Hans', 'Simplified Chinese', '请介绍你的工作经验。 TypeScript, Héllo 𠮷', '請介紹你的工作經驗。 TypeScript, Héllo 𠮷'],
] as const) {
  test(`Fish transcripts normalize to ${language} locally while Nemotron replies keep the selected language`, async () => {
    const requests: { messages?: { content: string }[]; input?: string }[] = [];
    const client = new OpenRouter({
      apiKey: 'test-key-not-real',
      httpClient: new HTTPClient({ fetcher: async input => {
        const request = input as Request;
        requests.push(await request.json());
        if (new URL(request.url).pathname.endsWith('/audio/transcriptions')) return Response.json({ text: source });
        if (new URL(request.url).pathname.endsWith('/audio/speech')) {
          return new Response(Uint8Array.of(73, 68, 51), { headers: { 'content-type': 'audio/mpeg' } });
        }
        return sse(event({ content: sample }) + event({}, 'stop') + 'data: [DONE]\n\n');
      } }),
    });
    const provider = new OpenRouterVoiceProvider(client);
    const signal = new AbortController().signal;
    assert.equal((await collect(provider.transcribe(Buffer.from('audio'), 'wav', signal, language))).join(''), sample);
    assert.equal((await collect(provider.respond([{ role: 'user', content: '開始' }], signal, 'Engineer at Example.', language))).join(''), sample);
    await collect(provider.speak(sample, signal));
    assert.equal(requests[0]!.messages, undefined);
    assert.equal(requests.length, 3);
    assert.match(requests[1]!.messages![0]!.content, new RegExp(`in ${script}`));
    assert.match(requests[1]!.messages![0]!.content, /must not override this language setting/);
    assert.equal(requests[2]!.input, sample);
  });
}

test('Nemotron receives one selected speaker per round and attributed history, never STT audio', async () => {
  let messages: { role: string; content: string; speaker?: string }[] = [];
  const client = new OpenRouter({ apiKey: 'test-key-not-real', httpClient: new HTTPClient({ fetcher: async input => {
    const request = input as Request;
    assert.equal(new URL(request.url).pathname, '/api/v1/chat/completions');
    messages = (await request.json()).messages;
    return sse(event({ content: 'What did you learn?' }) + event({}, 'stop'));
  } }) });
  const speaker = { index: 1, name: 'Priya', role: 'team lead', style: 'warm nudging', reveal: 'only if asked', firstTurn: true, arriving: false };
  await collect(new OpenRouterVoiceProvider(client).respond([
    { role: 'assistant', content: 'Tell me about yourself.', speaker: 'Marcus' },
    { role: 'user', content: 'Please let everyone speak now.' },
  ], new AbortController().signal, 'Three interviewers.', 'en', speaker));
  assert.match(messages[0]!.content, /Exactly one interviewer speaks per round/);
  assert.match(messages[0]!.content, /stop and wait for the candidate/);
  assert.ok(messages[0]!.content.includes(JSON.stringify(speaker)));
  assert.match(messages[0]!.content, /All other panel members stay silent/);
  assert.match(messages[1]!.content, /Previous interviewer: "Marcus"/);
  assert.equal(messages[1]!.speaker, undefined);
  assert.equal(messages[2]!.content, 'Please let everyone speak now.');
});

test('Fish STT handles silence, malformed responses, missing credentials, and HTTP failures', async () => {
  const signal = new AbortController().signal;
  await assert.rejects(collect(new OpenRouterVoiceProvider(undefined).transcribe(Buffer.from('audio'), 'wav', signal)), VoiceConfigurationError);
  const silent = new OpenRouter({ apiKey: 'test-key', httpClient: new HTTPClient({ fetcher: async () => Response.json({ text: '' }) }) });
  assert.deepEqual(await collect(new OpenRouterVoiceProvider(silent).transcribe(Buffer.from('audio'), 'wav', signal)), []);
  for (const response of [Response.json({}), Response.json({ text: 123 }), Response.json({ error: { code: 429, message: 'unavailable' } }, { status: 429 })]) {
    let calls = 0;
    const client = new OpenRouter({ apiKey: 'test-key', httpClient: new HTTPClient({ fetcher: async () => { calls++; return response; } }) });
    await assert.rejects(collect(new OpenRouterVoiceProvider(client).transcribe(Buffer.from('audio'), 'wav', signal)));
    assert.equal(calls, 1);
  }
});

test('Fish STT cancellation aborts the upstream request and suppresses the transcript', async () => {
  let markStarted!: () => void;
  const started = new Promise<void>(resolve => { markStarted = resolve; });
  let aborted = false;
  const client = new OpenRouter({ apiKey: 'test-key', httpClient: new HTTPClient({ fetcher: async input => {
    const request = input as Request;
    return new Promise<Response>((_resolve, reject) => {
      request.signal.addEventListener('abort', () => { aborted = true; reject(request.signal.reason); }, { once: true });
      markStarted();
    });
  } }) });
  const controller = new AbortController();
  const result = collect(new OpenRouterVoiceProvider(client).transcribe(Buffer.from('audio'), 'mp3', controller.signal));
  const rejected = assert.rejects(result);
  await started;
  controller.abort();
  await rejected;
  assert.equal(aborted, true);
});

test('SDK uses Fish Audio only and forwards speech bytes without buffering the full response', async () => {
  let cancelled = false;
  const client = new OpenRouter({
    apiKey: 'test-key-not-real',
    httpClient: new HTTPClient({ fetcher: async input => {
      const request = input as Request;
      assert.equal(new URL(request.url).pathname, '/api/v1/audio/speech');
      const body = await request.json();
      assert.deepEqual(body, {
        model: TTS_MODEL, input: 'Hello!', response_format: 'mp3',
        provider: { only: ['fish-audio'] }, voice: 'test-voice',
      });
      return new Response(new ReadableStream<Uint8Array>({
        start(controller) { controller.enqueue(Uint8Array.of(1, 2, 3)); },
        cancel() { cancelled = true; },
      }), { headers: { 'content-type': 'audio/mpeg' } });
    } }),
  });
  const provider = new OpenRouterVoiceProvider(client, 'test-voice');
  const controller = new AbortController();
  const stream = provider.speak('Hello!', controller.signal)[Symbol.asyncIterator]();
  assert.deepEqual((await stream.next()).value, Uint8Array.of(1, 2, 3));
  const next = stream.next();
  controller.abort();
  await assert.rejects(next);
  assert.equal(cancelled, true);
});

test('SDK rejects truncated and explicitly failed text streams', async () => {
  for (const body of [
    event({ content: 'partial' }) + 'data: [DONE]\n\n',
    event({ content: 'partial' }) + event({}, 'length') + 'data: [DONE]\n\n',
    `data: ${JSON.stringify({ error: { code: 429, message: 'rate limited' } })}\n\n`,
  ]) {
    const client = new OpenRouter({ apiKey: 'test-key-not-real', httpClient: new HTTPClient({ fetcher: async () => sse(body) }) });
    const provider = new OpenRouterVoiceProvider(client);
    await assert.rejects(collect(provider.respond([], new AbortController().signal)));
  }
});

test('SDK rejects empty speech and upstream HTTP failures', async () => {
  for (const response of [
    new Response(new Uint8Array(), { headers: { 'content-type': 'audio/mpeg' } }),
    new Response(JSON.stringify({ error: { message: 'unavailable', code: 429 } }), { status: 429, headers: { 'content-type': 'application/json' } }),
  ]) {
    const client = new OpenRouter({ apiKey: 'test-key-not-real', httpClient: new HTTPClient({ fetcher: async () => response }) });
    await assert.rejects(collect(new OpenRouterVoiceProvider(client).speak('Hello', new AbortController().signal)));
  }
});
