// Builds the extension host bundle (esbuild) and the webview bundle (Vite).
import * as esbuild from 'esbuild';
import { build as viteBuild } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

/** @type {esbuild.BuildOptions} */
const hostOptions = {
  entryPoints: [path.join(root, 'src/extension/extension.ts')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'node20',
  outfile: path.join(root, 'dist/extension.js'),
  external: ['vscode'],
  sourcemap: !production,
  minify: production,
  logLevel: 'info',
  legalComments: 'none',
};

/**
 * TypeScript compiler + type erasure as a separate bundle, loaded lazily by the host on the first
 * TypeScript run (keeps dist/extension.js small and activation fast). The compiler finds its default
 * lib files next to the bundle, so the ES lib declarations are copied into the same folder.
 */
const tsToolsOptions = {
  entryPoints: [path.join(root, 'src/core/analysis/typescript.ts')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'node20',
  outfile: path.join(root, 'dist/ts/ts-tools.js'),
  sourcemap: false,
  minify: production,
  logLevel: 'warning',
  legalComments: 'none',
};

function copyTypeScriptLibs() {
  const from = path.join(root, 'node_modules/typescript/lib');
  const to = path.join(root, 'dist/ts');
  fs.mkdirSync(to, { recursive: true });
  for (const file of fs.readdirSync(from)) {
    if (/^lib\..*\.d\.ts$/.test(file) && !/dom|webworker|scripthost/.test(file)) fs.copyFileSync(path.join(from, file), path.join(to, file));
  }
  // License of the bundled compiler (Apache-2.0).
  fs.copyFileSync(path.join(root, 'node_modules/typescript/LICENSE.txt'), path.join(to, 'TYPESCRIPT-LICENSE.txt'));
}

async function main() {
  if (production) fs.rmSync(path.join(root, 'dist'), { recursive: true, force: true });
  if (watch) {
    const ctx = await esbuild.context(hostOptions);
    await ctx.watch();
    await esbuild.build(tsToolsOptions);
    copyTypeScriptLibs();
    await viteBuild({ configFile: path.join(root, 'vite.config.mts'), mode: 'development', build: { watch: {} } });
    return;
  }
  await esbuild.build(hostOptions);
  await esbuild.build(tsToolsOptions);
  copyTypeScriptLibs();
  await viteBuild({ configFile: path.join(root, 'vite.config.mts'), mode: production ? 'production' : 'development', logLevel: 'warn' });
  console.log(`[build] done (${production ? 'production' : 'development'})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
