import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

// An explicit allowlist prevents serving .env, source files, or arbitrary paths.
export function staticHandler(root: string) {
  const files = new Map([
    ['/', ['interview.html', 'text/html; charset=utf-8']],
    ['/interview.html', ['interview.html', 'text/html; charset=utf-8']],
    ['/assets/interview.js', ['dist/web/interview.js', 'text/javascript; charset=utf-8']],
    ['/assets/recorder-worklet.js', ['dist/web/recorder-worklet.js', 'text/javascript; charset=utf-8']],
    ['/vendor/three.min.js', ['node_modules/three/build/three.min.js', 'text/javascript; charset=utf-8']],
    ['/vendor/GLTFLoader.js', ['node_modules/three/examples/js/loaders/GLTFLoader.js', 'text/javascript; charset=utf-8']],
  ]);
  return async (request: IncomingMessage, response: ServerResponse): Promise<boolean> => {
    const path = (request.url || '/').split('?')[0]!;
    const entry = files.get(path);
    if (!entry) return false;
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.setHeader('Allow', 'GET, HEAD');
      response.writeHead(405).end();
      return true;
    }
    const [file, mime] = entry as [string, string];
    try {
      const absolute = resolve(root, file);
      const metadata = await stat(absolute);
      response.setHeader('Content-Type', mime);
      response.setHeader('Content-Length', metadata.size);
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.setHeader('X-Frame-Options', 'DENY');
      response.setHeader('Referrer-Policy', 'same-origin');
      response.setHeader('Permissions-Policy', 'microphone=(self)');
      if (request.method === 'HEAD') response.end();
      else createReadStream(absolute).on('error', () => response.destroy()).pipe(response);
    } catch {
      response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' })
        .end('Frontend assets are unavailable. Run npm run build and restart the server.');
    }
    return true;
  };
}
