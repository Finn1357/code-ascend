import { rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@vscode/test-cli';

// Integration tests must start from a fresh profile: remove CODE//ASCEND's global storage
// (save file + mission files) left behind by a previous run of the test instance.
const root = path.dirname(fileURLToPath(import.meta.url));
rmSync(path.join(root, '.vscode-test', 'user-data', 'User', 'globalStorage', 'code-ascend.code-ascend'), { recursive: true, force: true });

export default defineConfig({
  files: 'out/integration/**/*.test.js',
  version: 'stable',
  mocha: { timeout: 60000, ui: 'bdd' },
  launchArgs: ['--disable-extensions', '--skip-welcome', '--skip-release-notes'],
});
