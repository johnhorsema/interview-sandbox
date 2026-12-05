import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import type { AddressInfo } from 'node:net';
import { Window } from 'happy-dom';
import { mountInterview } from '../web/interview.js';
import { setLanguage, t as translate } from '../web/i18n.js';
import type { Language } from '../src/protocol.js';
import { createVoiceServer } from '../src/server.js';
import { OpenRouterVoiceProvider, type VoiceProvider, type ConversationMessage } from '../src/openrouter.js';

let micStopped = 0;
let playbackCount = 0;
let denyMicrophone = false;

class AudioNodeStub {
  connect<T>(node: T) { return node; }
  disconnect() {}
}
class WorkletStub extends AudioNodeStub {
  port = {
    onmessage: undefined as ((event: { data: unknown }) => void) | undefined,
    postMessage: () => queueMicrotask(() => this.port.onmessage?.({ data: { type: 'stopped' } })),
    close() {},
  };
  constructor() {
    super();
    setTimeout(() => this.port.onmessage?.({ data: { type: 'samples', samples: new Float32Array(8000) } }), 5);
  }
}
class AudioContextStub {
  state = 'running';
  sampleRate = 16000;
  currentTime = 0;
  destination = {};
  audioWorklet = { addModule: async () => {} };
  async resume() {}
  async close() { this.state = 'closed'; }
  createMediaStreamSource() { return new AudioNodeStub(); }
  createGain() { return Object.assign(new AudioNodeStub(), { gain: { value: 1 } }); }
  async decodeAudioData() { return { duration: 0.01 }; }
  createBufferSource() {
    const source = Object.assign(new AudioNodeStub(), {
      buffer: null,
      onended: undefined as (() => void) | null | undefined,
      start() { playbackCount++; setTimeout(() => source.onended?.(), 10); },
      stop() {},
    });
    return source;
  }
}

class TestProvider implements VoiceProvider {
  audio?: Buffer;
  context?: string;
  language?: Language;
  histories: ConversationMessage[][] = [];
  async *transcribe(audio: Buffer) { this.audio = audio; yield 'My recorded answer.'; }
  async *respond(history: ConversationMessage[], _signal: AbortSignal, context?: string, language?: Language) {
    this.language = language;
    this.context = context;
    this.histories.push(history);
    yield 'Tell me ';
    await delay(5);
    yield 'about your experience.';
  }
  async *speak() { yield Uint8Array.of(73, 68, 51, 4, 5); }
}

async function until(check: () => boolean) {
  for (let i = 0; i < 300; i++) { if (check()) return; await delay(10); }
  assert.fail('Timed out waiting for the frontend state.');
}

async function setup(t: TestContext, provider: VoiceProvider, language: Language = 'en', context = 'Senior designer at Example Studio.') {
  micStopped = 0;
  playbackCount = 0;
  denyMicrophone = false;
  const app = createVoiceServer(provider);
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  const base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  const window = new Window({ url: base });
  const globals: Record<string, unknown> = {
    document: window.document, location: window.location, HTMLElement: window.HTMLElement, localStorage: window.localStorage,
    AudioContext: AudioContextStub, AudioWorkletNode: WorkletStub,
    navigator: { mediaDevices: { getUserMedia: async () => {
      if (denyMicrophone) throw new DOMException('Denied', 'NotAllowedError');
      return { getTracks: () => [{ stop: () => { micStopped++; } }] };
    } } },
  };
  const previous = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, value });
  const html = await readFile(new URL('../interview.html', import.meta.url), 'utf8');
  const markup = /sc\.innerHTML=`([\s\S]*?)`;/u.exec(html)?.[1];
  assert.ok(markup);
  setLanguage(language);
  const sceneMarkup = new Function('tr', 'chosen', 'IV', 'return `' + markup + '`;')(translate, { t: 'Senior Designer', co: 'Example Studio' }, { text: 'Test scene' });
  window.document.body.innerHTML = `<section id="scene">${sceneMarkup}</section>`;
  const root = window.document.getElementById('scene')!;
  const dispose = mountInterview(root as unknown as HTMLElement, context);
  t.after(async () => {
    dispose();
    setLanguage('en');
    await app.close();
    window.close();
    for (const key of Object.keys(globals)) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]!);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  const button = (id: string) => window.document.getElementById(id) as unknown as HTMLButtonElement;
  const text = (id: string) => window.document.getElementById(id)!.textContent;
  const ready = () => !button('voice-record').disabled;
  return { root, window, button, text, ready, dispose };
}

test('frontend begins the selected scenario, streams text/audio, and submits typed answers safely', async t => {
  const provider = new TestProvider();
  const { button, text, window, ready } = await setup(t, provider);
  assert.equal(button('voice-record').disabled, true);
  button('voice-start').click();
  await until(ready);
  assert.equal(provider.context, 'Senior designer at Example Studio.');
  assert.match(text('voice-log'), /Tell me about your experience\./);
  await until(() => playbackCount > 0);
  const input = window.document.getElementById('voice-answer') as unknown as HTMLTextAreaElement;
  input.value = '<img src=x onerror=alert(1)> I use WASD in my work.';
  input.dispatchEvent(new window.Event('input') as unknown as Event);
  button('voice-send').click();
  await until(() => provider.histories.length === 2 && ready());
  assert.match(text('voice-log'), /<img src=x/);
  assert.equal(window.document.querySelector('#voice-log img'), null);
  assert.equal(provider.histories[1]?.at(-1)?.content, '<img src=x onerror=alert(1)> I use WASD in my work.');
});

for (const language of ['en', 'zh-Hant', 'zh-Hans'] as const) {
  test(`${language} panel replies keep one speaker label per round and conceal hidden identities`, async t => {
    const provider = new TestProvider();
    const { button, window, ready } = await setup(t, provider, language, JSON.stringify({ panel: [
      { name: 'Hidden Marcus', seat: 'on the left', reveal: 'only if asked' },
      { name: '<img src=x onerror=alert(1)>', seat: 'in the middle', speaksFirst: true, reveal: 'introduces self when first speaking' },
      { name: 'Hidden Helen', seat: 'on the right', reveal: 'only if asked' },
    ] }));
    button('voice-start').click();
    await until(ready);
    const input = window.document.getElementById('voice-answer') as unknown as HTMLTextAreaElement;
    for (let round = 1; round < 3; round++) {
      input.value = 'My answer';
      input.dispatchEvent(new window.Event('input') as unknown as Event);
      button('voice-send').click();
      await until(() => provider.histories.length === round + 1 && ready());
    }
    const replies = [...window.document.querySelectorAll('#voice-log [data-speaker]')];
    assert.deepEqual(replies.map(item => item.getAttribute('data-speaker')), ['1', '2', '0']);
    assert.deepEqual(replies.map(item => item.querySelector('b')!.textContent), [
      `${translate('Interviewer')} · <img src=x onerror=alert(1)>`,
      `${translate('Interviewer')} · ${translate('on the right')}`,
      `${translate('Interviewer')} · ${translate('on the left')}`,
    ]);
    assert.equal(window.document.querySelector('#voice-log img'), null);
    assert.doesNotMatch(window.document.getElementById('voice-log')!.textContent, /Hidden Marcus|Hidden Helen/);
  });
}

test('microphone records PCM, uploads WAV through the client, and releases the media tracks', async t => {
  const provider = new TestProvider();
  const { button, text, ready } = await setup(t, provider);
  button('voice-start').click();
  await until(ready);
  button('voice-record').click();
  await until(() => button('voice-record').textContent === 'Send recording');
  await delay(20);
  button('voice-record').click();
  await until(() => !!provider.audio && ready());
  assert.equal(provider.audio?.toString('ascii', 0, 4), 'RIFF');
  assert.equal(provider.audio?.readUInt32LE(24), 16000);
  assert.match(text('voice-log'), /My recorded answer\./);
  assert.equal(micStopped, 1);
});

test('permission denial offers typed input, and leaving stops recording', async t => {
  const { button, text, ready, dispose } = await setup(t, new TestProvider());
  button('voice-start').click();
  await until(ready);
  denyMicrophone = true;
  button('voice-record').click();
  await until(() => /permission was denied/.test(text('voice-error')));
  assert.equal(ready(), true);
  denyMicrophone = false;
  button('voice-record').click();
  await until(() => button('voice-record').textContent === 'Send recording');
  dispose();
  assert.equal(micStopped, 1);
});

for (const language of ['zh-Hant', 'zh-Hans'] as const) {
  test(`${language} controls and session configuration preserve Chinese IME input`, async t => {
    const provider = new TestProvider();
    const { button, text, window, ready } = await setup(t, provider, language);
    assert.equal(window.document.documentElement.lang, language);
    assert.equal(text('voice-start'), translate('Begin interview'));
    assert.equal(text('voice-send'), translate('Send answer'));
    button('voice-start').click();
    await until(ready);
    assert.equal(provider.language, language);
    assert.equal(provider.histories[0]?.[0]?.content, translate('I am ready. Please introduce yourself as appropriate and ask the first interview question.'));
    const input = window.document.getElementById('voice-answer')!;
    (input as unknown as HTMLTextAreaElement).value = language === 'zh-Hant' ? '我有五年軟體開發經驗。' : '我有五年软件开发经验。';
    input.dispatchEvent(new window.Event('input'));
    const composing = new window.KeyboardEvent('keydown', { key: 'Enter', isComposing: true, cancelable: true });
    input.dispatchEvent(composing);
    assert.equal(composing.defaultPrevented, false);
    assert.equal(provider.histories.length, 1);
    input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    await until(() => provider.histories.length === 2 && ready());
    assert.match(text('voice-log'), /我有五年/);
    assert.match(text('voice-log'), new RegExp(translate('Interviewer')));
    denyMicrophone = true;
    button('voice-record').click();
    await until(() => text('voice-error') === translate('Microphone permission was denied. Allow it in browser settings, or type your answer below.'));
  });

  test(`${language} displays localized actionable server errors`, async t => {
    const { button, text, ready } = await setup(t, new OpenRouterVoiceProvider(undefined), language);
    button('voice-start').click();
    await until(() => /openrouter_key/.test(text('voice-error')));
    assert.equal(ready(), true);
    assert.ok(text('voice-error').includes(translate('You can try another answer.')));
    assert.ok(text('voice-log').includes(translate('No reply was received.')));
  });
}

test('missing server credentials are shown as an actionable error without breaking the page', async t => {
  const { button, text, ready } = await setup(t, new OpenRouterVoiceProvider(undefined));
  button('voice-start').click();
  await until(() => /openrouter_key/.test(text('voice-error')));
  assert.equal(ready(), true);
  assert.match(text('voice-log'), /No reply was received/);
});
