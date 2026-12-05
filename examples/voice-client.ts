// Run the server with npm run dev, then:
// npm run example:voice -- ./answer.wav
// In another project, install packages/client and import from '@interview-simulator/client'.
import { readFile, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { InterviewClient, decodeBase64 } from '../packages/client/src/index.js';

const file = process.argv[2];
if (!file || !['.wav', '.mp3'].includes(extname(file).toLowerCase())) {
  throw new Error('Usage: npm run example:voice -- ./answer.wav (or .mp3)');
}
const requestId = crypto.randomUUID();
const segments = new Map<number, Uint8Array[]>();
const writes: Promise<void>[] = [];
const client = new InterviewClient(process.env.VOICE_API_URL || 'http://127.0.0.1:3001', {
  onEvent(event) {
    if (event.type === 'transcript.done') console.log(`You: ${event.text}`);
    if (event.type === 'response.delta') process.stdout.write(event.delta);
    if (event.type === 'speech.start') segments.set(event.segment, []);
    if (event.type === 'speech.chunk') segments.get(event.segment)?.push(decodeBase64(event.data));
    if (event.type === 'speech.end') {
      const output = `reply-${requestId}-${event.segment}.mp3`;
      // Each segment is an independent MP3. Save/play them in segment order.
      const writing = writeFile(output, Buffer.concat(segments.get(event.segment) || []), { flag: 'wx' });
      void writing.catch(() => {});
      writes.push(writing);
      segments.delete(event.segment);
    }
  },
});

try {
  const audio = await readFile(file);
  await client.connect();
  const done = client.waitFor(event => 'requestId' in event && event.requestId === requestId &&
    ['response.done', 'response.cancelled', 'error'].includes(event.type));
  void done.catch(() => {});
  await client.sendAudio(audio, extname(file).toLowerCase() === '.wav' ? 'wav' : 'mp3', { requestId });
  const result = await done;
  if (result.type === 'error') throw new Error(`${result.code}: ${result.message}`);
  await Promise.all(writes);
  console.log(`\nSaved ${writes.length} MP3 segments.`);
} finally {
  client.close();
}
