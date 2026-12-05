import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

export function readConfig(env: NodeJS.ProcessEnv = process.env, requireApiKey = true) {
  const apiKey = env.openrouter_key?.trim() || env.OPENROUTER_API_KEY?.trim();
  if (requireApiKey && !apiKey) throw new Error('Set openrouter_key in .env (or OPENROUTER_API_KEY) to enable AI interviews.');
  return {
    apiKey,
    host: env.HOST || '127.0.0.1',
    port: z.coerce.number().int().min(1).max(65535).parse(env.PORT || '3001'),
    turnTimeoutMs: z.coerce.number().int().min(1000).max(600000).parse(env.TURN_TIMEOUT_MS || '120000'),
    allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean),
    voice: env.TTS_VOICE?.trim() || undefined,
  };
}

export function loadConfig(requireApiKey = true) {
  loadEnv({ quiet: true });
  return readConfig(process.env, requireApiKey);
}
