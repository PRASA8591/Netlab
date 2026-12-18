import esbuild from 'esbuild';
import path from 'node:path';

const entryPoint = path.resolve('src/server/apiApp.ts');
const outfile = path.resolve('api/_apiAppBundle.mjs');

await esbuild.build({
  entryPoints: [entryPoint],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  packages: 'external',
  sourcemap: false,
  logLevel: 'info',
  banner: {
    js: '// Generated from src/server/apiApp.ts via scripts/buildApiBundle.mjs — do not edit manually.',
  },
});
