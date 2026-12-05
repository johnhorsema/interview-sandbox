import type { ClientMessage, ServerMessage, Health } from './generated/types.js';
import { encodeBase64 } from './audio.js';

export interface ClientOptions {
  onEvent?: (event: ServerMessage) => void;
  onError?: (error: Error) => void;
  onClose?: (event: CloseEvent) => void;
  connectTimeoutMs?: number;
  webSocketFactory?: (url: string) => WebSocket;
}

type WireConfig = { path: string; version: string; maxAudioBytes: number; maxChunkBytes: number };
type AudioFormat = Extract<ClientMessage, { type: 'audio.start' }>['format'];

export class VoiceTransport {
  private socket?: WebSocket;
  private ready = false;
  private listeners = new Set<(event: ServerMessage) => void>();
  private pending = new Set<(error: Error) => void>();
  private readonly url: URL;

  constructor(baseUrl: string, private readonly options: ClientOptions, private readonly wire: WireConfig) {
    this.url = new URL(baseUrl);
    if (!['http:', 'https:', 'ws:', 'wss:'].includes(this.url.protocol)) throw new Error('Use an HTTP(S) or WS(S) server URL.');
    if (this.url.username || this.url.password) throw new Error('Do not put credentials in the server URL.');
    this.url.protocol = ['https:', 'wss:'].includes(this.url.protocol) ? 'wss:' : 'ws:';
    this.url.pathname = wire.path;
    this.url.search = '';
    this.url.hash = '';
    if (options.onEvent) this.listeners.add(options.onEvent);
  }

  async connect(): Promise<void> {
    if (this.socket && this.socket.readyState !== 3) throw new Error('Wait for the previous connection to close before reconnecting.');
    const socket = this.options.webSocketFactory?.(this.url.href) ?? new WebSocket(this.url.href);
    this.socket = socket;
    this.ready = false;
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => fail(new Error('Voice API connection timed out.')), this.options.connectTimeoutMs ?? 15_000);
      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.close();
        reject(error);
      };
      socket.addEventListener('message', event => {
        if (this.socket !== socket) return;
        let message: ServerMessage;
        try {
          const parsed: unknown = JSON.parse(String(event.data));
          if (!parsed || typeof parsed !== 'object' || !('type' in parsed) || typeof parsed.type !== 'string') throw new Error();
          message = parsed as ServerMessage;
        } catch {
          const error = new Error('Voice API sent an invalid protocol message.');
          fail(error);
          this.options.onError?.(error);
          socket.close(1002, 'Invalid protocol message');
          return;
        }
        if (message.type === 'session.ready' && !settled) {
          if (message.protocolVersion !== this.wire.version) {
            fail(new Error('Incompatible voice API protocol version.'));
            return;
          }
          this.ready = true;
          settled = true;
          clearTimeout(timer);
          resolve();
        }
        for (const listener of [...this.listeners]) {
          try { listener(message); } catch (error) {
            this.options.onError?.(error instanceof Error ? error : new Error('Event handler failed.'));
          }
        }
      });
      socket.addEventListener('error', () => {
        if (this.socket !== socket) return;
        const error = new Error('Voice API WebSocket connection failed.');
        fail(error);
        this.options.onError?.(error);
      });
      socket.addEventListener('close', event => {
        if (this.socket !== socket) return;
        this.ready = false;
        const error = new Error(`Voice API connection closed (${event.code}).`);
        fail(error);
        for (const rejectPending of [...this.pending]) rejectPending(error);
        this.options.onClose?.(event);
      });
    });
  }

  onEvent(listener: (event: ServerMessage) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  waitFor(predicate: (event: ServerMessage) => boolean, options: { signal?: AbortSignal; timeoutMs?: number } = {}): Promise<ServerMessage> {
    if (!this.ready) return Promise.reject(new Error('Connect before waiting for events.'));
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer);
        unsubscribe();
        this.pending.delete(fail);
        options.signal?.removeEventListener('abort', abort);
      };
      const fail = (error: Error) => { cleanup(); reject(error); };
      const abort = () => fail(new Error('Waiting for the voice API was cancelled.'));
      const unsubscribe = this.onEvent(event => {
        try { if (predicate(event)) { cleanup(); resolve(event); } } catch { fail(new Error('Event predicate failed.')); }
      });
      const timer = setTimeout(() => fail(new Error('Waiting for the voice API timed out.')), options.timeoutMs ?? 130_000);
      this.pending.add(fail);
      options.signal?.addEventListener('abort', abort, { once: true });
      if (options.signal?.aborted) abort();
    });
  }

  send(message: ClientMessage): void {
    if (!this.ready || this.socket?.readyState !== 1) throw new Error('Connect to the voice API before sending messages.');
    if (this.socket.bufferedAmount > 2 * 1024 * 1024) throw new Error('Voice API send buffer is full.');
    this.socket.send(JSON.stringify(message));
  }

  // Sends a complete encoded recording in bounded chunks. Resolves after commit,
  // not after the response; listen for response.done or error using requestId.
  async sendAudio(audio: Uint8Array, format: AudioFormat, options: { requestId?: string; signal?: AbortSignal } = {}): Promise<string> {
    if (!audio.length || audio.length > this.wire.maxAudioBytes) throw new Error(`Audio must be between 1 and ${this.wire.maxAudioBytes} bytes.`);
    options.signal?.throwIfAborted();
    const requestId = options.requestId ?? crypto.randomUUID();
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(requestId)) throw new Error('Invalid requestId.');
    const waiting = new AbortController();
    const cancelWait = () => waiting.abort();
    options.signal?.addEventListener('abort', cancelWait, { once: true });
    let shouldCancel = false;
    try {
      const accepted = this.waitFor(event => 'requestId' in event && event.requestId === requestId &&
        (event.type === 'audio.accepted' || event.type === 'error'), { signal: waiting.signal, timeoutMs: 15_000 });
      // A send failure must not leave a rejected waiter unobserved.
      void accepted.catch(() => {});
      this.send({ type: 'audio.start', requestId, format });
      shouldCancel = true;
      const event = await accepted;
      if (event.type === 'error') {
        shouldCancel = false;
        throw new Error(event.message);
      }
      const deadline = Date.now() + 30_000;
      for (let offset = 0; offset < audio.length; offset += this.wire.maxChunkBytes) {
        options.signal?.throwIfAborted();
        while ((this.socket?.bufferedAmount ?? 0) > 256 * 1024) {
          if (this.socket?.readyState !== 1) throw new Error('Connection closed during audio upload.');
          if (Date.now() > deadline) throw new Error('Audio upload timed out.');
          await new Promise(resolve => setTimeout(resolve, 10));
          options.signal?.throwIfAborted();
        }
        this.send({ type: 'audio.chunk', requestId, data: encodeBase64(audio.subarray(offset, offset + this.wire.maxChunkBytes)) });
      }
      options.signal?.throwIfAborted();
      this.send({ type: 'audio.commit', requestId });
      return requestId;
    } catch (error) {
      if (shouldCancel && this.ready) {
        try { this.send({ type: 'response.cancel', requestId }); } catch { /* Preserve the upload error. */ }
      }
      throw error;
    } finally {
      waiting.abort();
      options.signal?.removeEventListener('abort', cancelWait);
    }
  }

  async health(signal?: AbortSignal): Promise<Health> {
    const url = new URL(this.url);
    url.protocol = url.protocol === 'wss:' ? 'https:' : 'http:';
    url.pathname = '/health';
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`Health check failed (${response.status}).`);
    return response.json() as Promise<Health>;
  }

  close(): void {
    this.ready = false;
    for (const reject of [...this.pending]) reject(new Error('Voice API client closed.'));
    this.socket?.close(1000, 'Client closed');
  }
}
