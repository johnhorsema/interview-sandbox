/* Generated from src/protocol.ts by npm run generate:client. Do not edit. */
import { VoiceTransport, type ClientOptions } from '../transport.js';
import type { ClientMessage } from './types.js';
export class InterviewClient extends VoiceTransport {
  constructor(baseUrl: string, options: ClientOptions = {}) {
    super(baseUrl, options, {"path":"/api/voice","version":"2","maxAudioBytes":10485760,"maxChunkBytes":49152});
  }
  configureSession(payload: Omit<Extract<ClientMessage, { type: 'session.configure' }>, 'type'>): void {
    this.send({ ...payload, type: 'session.configure' });
  }
  startAudio(payload: Omit<Extract<ClientMessage, { type: 'audio.start' }>, 'type'>): void {
    this.send({ ...payload, type: 'audio.start' });
  }
  appendAudio(payload: Omit<Extract<ClientMessage, { type: 'audio.chunk' }>, 'type'>): void {
    this.send({ ...payload, type: 'audio.chunk' });
  }
  commitAudio(payload: Omit<Extract<ClientMessage, { type: 'audio.commit' }>, 'type'>): void {
    this.send({ ...payload, type: 'audio.commit' });
  }
  sendText(payload: Omit<Extract<ClientMessage, { type: 'text.input' }>, 'type'>): void {
    this.send({ ...payload, type: 'text.input' });
  }
  cancel(payload: Omit<Extract<ClientMessage, { type: 'response.cancel' }>, 'type'>): void {
    this.send({ ...payload, type: 'response.cancel' });
  }
  resetSession(): void { this.send({ type: 'session.reset' }); }
}
