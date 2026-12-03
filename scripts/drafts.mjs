// Verifies course drafts (content/drafts) with the same tools as the shipped packs, before a draft
// is moved to content/packs:
//   npm run drafts:fill  — fills every ?fill placeholder in the drafts with REAL output
//   npm run drafts:test  — runs the content execution tests against the drafts
//                          (fails when a draft's language has no runtime on this machine)
// Both only set ASCEND_CONTENT_ROOT=content/drafts and start Vitest.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2];
const runs = {
  fill: ['run', '--config', 'vitest.authoring.config.mts'],
  test: ['run', 'test/content/execution.test.ts'],
};
if (!(mode in runs)) {
  console.error('usage: node scripts/drafts.mjs fill|test');
  process.exit(2);
}
const vitest = path.join(root, 'node_modules', 'vitest', 'vitest.mjs');
const result = spawnSync(process.execPath, [vitest, ...runs[mode]], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, ASCEND_CONTENT_ROOT: 'content/drafts' },
});
process.exit(result.status ?? 1);
