import { createServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import {
  clientMessageSchema, serverMessageSchema, healthSchema, PROTOCOL_VERSION,
  WS_PATH, MAX_WS_PAYLOAD, type ServerMessage,
} from './protocol.js';
import type { VoiceProvider } from './openrouter.js';
import { VoiceSession } from './session.js';
import { staticHandler } from './static.js';

export function createVoiceServer(provider: VoiceProvider, options: {
  allowedOrigins?: string[];
  turnTimeoutMs?: number;
  maxConnections?: number;
  rootDirectory?: string;
} = {}) {
  const schemas = {
    protocolVersion: PROTOCOL_VERSION, websocketPath: WS_PATH,
    clientMessage: z.toJSONSchema(clientMessageSchema),
    serverMessage: z.toJSONSchema(serverMessageSchema),
    health: z.toJSONSchema(healthSchema),
  };
  const serveStatic = staticHandler(options.rootDirectory ?? process.cwd());
  const server = createServer(async (request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Cache-Control', 'no-store');
    const origin = request.headers.origin;
    if (origin && originAllowed(origin, request.headers.host, options.allowedOrigins || [])) {
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Vary', 'Origin');
    }
    if (await serveStatic(request, response)) return;
    if (request.method === 'GET' && request.url === '/health') {
      response.end(JSON.stringify({ status: 'ok', protocolVersion: PROTOCOL_VERSION }));
    } else if (request.method === 'GET' && request.url === '/api/schema') {
      response.end(JSON.stringify(schemas));
    } else {
      response.writeHead(404).end(JSON.stringify({ error: 'Not found' }));
    }
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_WS_PAYLOAD, perMessageDeflate: false });
  const sessions = new Map<WebSocket, VoiceSession>();
  const alive = new WeakSet<WebSocket>();

  server.on('upgrade', (request, socket, head) => {
    socket.on('error', () => {});
    const reject = (status: string) => {
      socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    };
    if (request.url !== WS_PATH) return reject('404 Not Found');
    const origin = request.headers.origin;
    // Prevent cross-site access to the local server's OpenRouter credential.
    // Native clients omit Origin; put authentication in front before public deployment.
    if (origin && !originAllowed(origin, request.headers.host, options.allowedOrigins || [])) {
      return reject('403 Forbidden');
    }
    if (wss.clients.size >= (options.maxConnections ?? 32)) return reject('503 Service Unavailable');
    wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws, request));
  });

  wss.on('connection', ws => {
    alive.add(ws);
    const send = (message: ServerMessage) => new Promise<void>((resolve, reject) => {
      if (ws.readyState !== WebSocket.OPEN) return reject(new Error('WebSocket is closed.'));
      if (ws.bufferedAmount > 2 * 1024 * 1024) {
        ws.terminate();
        return reject(new Error('Client is too slow.'));
      }
      ws.send(JSON.stringify(message), error => error ? reject(error) : resolve());
    });
    const session = new VoiceSession(provider, send, options.turnTimeoutMs);
    sessions.set(ws, session);
    let messageCount = 0;
    let windowStart = Date.now();
    ws.on('message', (data, binary) => {
      if (Date.now() - windowStart >= 1000) {
        windowStart = Date.now();
        messageCount = 0;
      }
      if (++messageCount > 512) {
        session.close();
        ws.close(1008, 'Message rate exceeded');
        return;
      }
      if (binary) {
        void send({ type: 'error', code: 'INVALID_MESSAGE', message: 'Use JSON messages with base64 audio chunks.' }).catch(() => ws.terminate());
        return;
      }
      session.receive(data.toString());
    });
    ws.on('pong', () => alive.add(ws));
    ws.on('error', () => { session.close(); ws.terminate(); });
    ws.on('close', () => { session.close(); sessions.delete(ws); });
    session.ready();
  });
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) ws.terminate();
      else { alive.delete(ws); ws.ping(); }
    }
  }, 30_000);
  heartbeat.unref();
  server.once('close', () => clearInterval(heartbeat));

  return {
    server,
    async close() {
      clearInterval(heartbeat);
      for (const [ws, session] of sessions) { session.close(); ws.terminate(); }
      await new Promise<void>(resolve => wss.close(() => resolve()));
      if (server.listening) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    },
  };
}

function originAllowed(origin: string, host: string | undefined, allowed: string[]): boolean {
  if (allowed.includes(origin)) return true;
  try {
    const url = new URL(origin);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.host === host;
  } catch { return false; }
}
