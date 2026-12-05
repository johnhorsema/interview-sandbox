import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { compile, type JSONSchema } from 'json-schema-to-typescript';
import { z } from 'zod';
import {
  clientMessageSchema, serverMessageSchema, healthSchema, operations,
  WS_PATH, PROTOCOL_VERSION, MAX_AUDIO_BYTES, MAX_CHUNK_BYTES,
} from '../src/protocol.js';

const root = new URL('../packages/client/', import.meta.url);
const generated = new URL('src/generated/', root);
await mkdir(generated, { recursive: true });
const schemas = {
  clientMessage: z.toJSONSchema(clientMessageSchema),
  serverMessage: z.toJSONSchema(serverMessageSchema),
  health: z.toJSONSchema(healthSchema),
};
const banner = '/* Generated from src/protocol.ts by npm run generate:client. Do not edit. */';
const types = await Promise.all(Object.entries(schemas).map(([name, schema]) =>
  compile(schema as JSONSchema, name[0]!.toUpperCase() + name.slice(1), { bannerComment: '', additionalProperties: false }),
));
await writeFile(new URL('types.ts', generated), `${banner}\n${types.join('\n')}`);
const methods = Object.entries(operations).map(([name, type]) => {
  const fields = clientMessageSchema.options.find(option => option.shape.type.value === type)!.shape;
  return Object.keys(fields).length === 1
    ? `  ${name}(): void { this.send({ type: '${type}' }); }`
    : `  ${name}(payload: Omit<Extract<ClientMessage, { type: '${type}' }>, 'type'>): void {\n    this.send({ ...payload, type: '${type}' });\n  }`;
});
await writeFile(new URL('client.ts', generated), `${banner}
import { VoiceTransport, type ClientOptions } from '../transport.js';
import type { ClientMessage } from './types.js';
export class InterviewClient extends VoiceTransport {
  constructor(baseUrl: string, options: ClientOptions = {}) {
    super(baseUrl, options, ${JSON.stringify({ path: WS_PATH, version: PROTOCOL_VERSION, maxAudioBytes: MAX_AUDIO_BYTES, maxChunkBytes: MAX_CHUNK_BYTES })});
  }
${methods.join('\n')}
}
`);
await writeFile(new URL('schema.json', root), JSON.stringify({ protocolVersion: PROTOCOL_VERSION, websocketPath: WS_PATH, ...schemas }, null, 2) + '\n');
console.log(`Generated API client and wire schemas in ${fileURLToPath(root)}`);
