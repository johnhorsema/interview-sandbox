import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { SpeechPlayer } from '../web/speech-player.js';

test('unmuting halfway through a segment does not try to decode an incomplete MP3', async () => {
  let decoded = 0;
  let errors = 0;
  const player = new SpeechPlayer(() => {
    decoded++;
    throw new Error('Incomplete audio should not be decoded.');
  }, () => {}, () => { errors++; });
  player.enabled = false;
  player.receive({ type: 'speech.start', requestId: 'test', segment: 0, text: 'Hello.', mimeType: 'audio/mpeg' });
  player.enabled = true;
  player.receive({ type: 'speech.chunk', requestId: 'test', segment: 0, sequence: 1, data: 'AQID' });
  player.receive({ type: 'speech.end', requestId: 'test', segment: 0 });
  await delay(0);
  assert.equal(decoded, 0);
  assert.equal(errors, 0);
  assert.equal(player.playing, false);
});
