// Compiles integration tests (Mocha, run inside VS Code) to out/integration.
import * as esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'test/integration');
const entries = fs.readdirSync(dir).filter((f) => f.endsWith('.test.ts')).map((f) => path.join(dir, f));

await esbuild.build({
  entryPoints: entries,
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'node20',
  outdir: path.join(root, 'out/integration'),
  external: ['vscode', 'mocha'],
  sourcemap: true,
  logLevel: 'info',
});
