// Explicit live check: sends only synthetic test speech to the requested free models.
// No recordings or API credentials are written to disk or logged.
import { OpenRouter } from '@openrouter/sdk';
import { loadConfig } from '../src/config.js';
import { OpenRouterVoiceProvider } from '../src/openrouter.js';

let stage = 'configuration';
try {
  const config = loadConfig();
  const provider = new OpenRouterVoiceProvider(new OpenRouter({ apiKey: config.apiKey }), config.voice);
  const signal = AbortSignal.timeout(config.turnTimeoutMs);
  stage = 'Fish Audio speech synthesis';
  const input: Uint8Array[] = [];
  for await (const chunk of provider.speak('I am applying for a software engineering role.', signal)) input.push(chunk);
  console.log(`Speech synthesis passed (${input.reduce((sum, chunk) => sum + chunk.length, 0)} bytes).`);
  stage = 'Fish Audio transcription';
  let transcript = '';
  for await (const delta of provider.transcribe(Buffer.concat(input), 'mp3', signal)) transcript += delta;
  if (!transcript.trim()) throw new Error('Empty transcript');
  console.log('Audio transcription passed.');
  stage = 'Nemotron response streaming';
  let reply = '';
  for await (const delta of provider.respond([{ role: 'user', content: transcript }], signal)) reply += delta;
  if (!reply.trim()) throw new Error('Empty reply');
  console.log('Response streaming passed.');
  stage = 'Fish Audio reply synthesis';
  let bytes = 0;
  for await (const chunk of provider.speak(reply, signal)) bytes += chunk.length;
  console.log(`Reply synthesis passed (${bytes} bytes).`);
} catch {
  console.error(stage === 'configuration'
    ? 'Live check blocked: save openrouter_key in .env first.'
    : `Live check failed at ${stage}. Check credentials, free-model availability, rate limits, and supported audio formats.`);
  process.exitCode = 1;
}
