import { build } from 'esbuild';

await build({
  entryPoints: ['web/interview.ts', 'web/recorder-worklet.js'],
  outdir: 'dist/web',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  logLevel: 'info',
});
