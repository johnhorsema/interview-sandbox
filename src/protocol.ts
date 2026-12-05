import { z } from 'zod';

export const STT_MODEL = 'fish-audio/transcribe-2-pro:free';
export const CHAT_MODEL = 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free';
export const TTS_MODEL = 'fish-audio/s3-pro:free';
export const WS_PATH = '/api/voice';
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const MAX_CHUNK_BYTES = 48 * 1024;
export const MAX_TEXT_LENGTH = 8_000;
export const MAX_RESPONSE_LENGTH = 12_000;
export const MAX_WS_PAYLOAD = 96 * 1024;
export const PROTOCOL_VERSION = '2';

const requestId = z.string().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/);
const audioFormat = z.enum(['wav', 'mp3']);
export const languageSchema = z.enum(['en', 'zh-Hant', 'zh-Hans']);
export type Language = z.infer<typeof languageSchema>;
const base64 = z.string().min(4).max(4 * Math.ceil(MAX_CHUNK_BYTES / 3))
  .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/);

// A recording can be uploaded incrementally, but must form one complete WAV/MP3.
// OpenRouter processes it after audio.commit; this is not a realtime STT API.
export const clientMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('session.configure'), context: z.string().trim().min(1).max(12_000), language: languageSchema.optional() }),
  z.strictObject({ type: z.literal('audio.start'), requestId, format: audioFormat }),
  z.strictObject({ type: z.literal('audio.chunk'), requestId, data: base64 }),
  z.strictObject({ type: z.literal('audio.commit'), requestId }),
  z.strictObject({ type: z.literal('text.input'), requestId, text: z.string().trim().min(1).max(MAX_TEXT_LENGTH) }),
  z.strictObject({ type: z.literal('response.cancel'), requestId }),
  z.strictObject({ type: z.literal('session.reset') }),
]);

export const serverMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('session.ready'), sessionId: z.string(), protocolVersion: z.literal(PROTOCOL_VERSION),
    models: z.strictObject({ transcription: z.literal(STT_MODEL), response: z.literal(CHAT_MODEL), speech: z.literal(TTS_MODEL) }),
    audioFormats: z.array(audioFormat), maxAudioBytes: z.number().int(), maxChunkBytes: z.number().int(),
  }),
  z.strictObject({ type: z.literal('session.configured') }),
  z.strictObject({ type: z.literal('audio.accepted'), requestId }),
  z.strictObject({ type: z.literal('transcript.delta'), requestId, delta: z.string() }),
  z.strictObject({ type: z.literal('transcript.done'), requestId, text: z.string() }),
  z.strictObject({
    type: z.literal('response.start'), requestId,
    speaker: z.strictObject({ index: z.number().int().min(0).max(2), name: z.string().optional(), seat: z.string().nullable().optional() }).optional(),
  }),
  z.strictObject({ type: z.literal('response.delta'), requestId, delta: z.string() }),
  z.strictObject({ type: z.literal('response.text.done'), requestId, text: z.string() }),
  z.strictObject({ type: z.literal('speech.start'), requestId, segment: z.number().int(), text: z.string(), mimeType: z.literal('audio/mpeg') }),
  z.strictObject({ type: z.literal('speech.chunk'), requestId, segment: z.number().int(), sequence: z.number().int(), data: z.string() }),
  z.strictObject({ type: z.literal('speech.end'), requestId, segment: z.number().int() }),
  z.strictObject({ type: z.literal('response.done'), requestId }),
  z.strictObject({ type: z.literal('response.cancelled'), requestId }),
  z.strictObject({ type: z.literal('session.reset') }),
  z.strictObject({
    type: z.literal('error'), requestId: requestId.optional(),
    code: z.enum(['INVALID_MESSAGE', 'INVALID_STATE', 'BUSY', 'AUDIO_TOO_LARGE', 'INVALID_AUDIO', 'UPSTREAM_ERROR', 'NOT_CONFIGURED', 'TIMEOUT']),
    message: z.string(),
  }),
]);

export type ClientMessage = z.infer<typeof clientMessageSchema>;
export type ServerMessage = z.infer<typeof serverMessageSchema>;
export type AudioFormat = z.infer<typeof audioFormat>;

export const healthSchema = z.strictObject({ status: z.literal('ok'), protocolVersion: z.literal(PROTOCOL_VERSION) });

// Code generation uses these operation names together with the wire schemas.
export const operations = {
  configureSession: 'session.configure',
  startAudio: 'audio.start',
  appendAudio: 'audio.chunk',
  commitAudio: 'audio.commit',
  sendText: 'text.input',
  cancel: 'response.cancel',
  resetSession: 'session.reset',
} as const satisfies Record<string, ClientMessage['type']>;
