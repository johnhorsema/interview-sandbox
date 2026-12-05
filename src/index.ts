import { OpenRouter } from '@openrouter/sdk';
import { loadConfig } from './config.js';
import { OpenRouterVoiceProvider } from './openrouter.js';
import { createVoiceServer } from './server.js';
import { WS_PATH } from './protocol.js';

try {
  const config = loadConfig(false);
  const client = config.apiKey ? new OpenRouter({ apiKey: config.apiKey, appTitle: 'Interview Sandbox' }) : undefined;
  const app = createVoiceServer(new OpenRouterVoiceProvider(client, config.voice), config);
  app.server.once('error', () => {
    console.error('Unable to start the server. Check HOST and PORT.');
    process.exitCode = 1;
    void app.close();
  });
  app.server.listen(config.port, config.host, () => {
    console.log(`Interview Sandbox: http://localhost:${config.port}`);
    console.log(`Voice API listening at ws://${config.host}:${config.port}${WS_PATH}`);
    if (!config.apiKey) console.warn('Frontend is available. Save openrouter_key in .env and restart to enable AI interviews.');
    if (!['127.0.0.1', 'localhost', '::1'].includes(config.host)) {
      console.warn('Non-loopback binding: deploy behind authentication, TLS, and rate limiting.');
    }
  });
  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    void app.close().catch(() => { process.exitCode = 1; });
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Unable to start the server.');
  process.exitCode = 1;
}
