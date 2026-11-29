// Release guard (runs before `npm run package`): every VSIX must carry the right name.
// - package.json version must be the newest CHANGELOG entry (so the packaged changelog matches)
// - a VSIX with this version must not exist yet (re-packaging the same version needs ASCEND_REPACKAGE=1)
// Background: in 0.3.0 a VSIX was packaged before the version bump and overwrote the 0.2.0 file.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const changelog = readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
const newest = /^## (\d+\.\d+\.\d+)/m.exec(changelog)?.[1];
const problems = [];

if (newest !== pkg.version) {
  problems.push(`package.json says ${pkg.version}, but the newest CHANGELOG entry is ${newest ?? 'missing'}. Bump the version or add the changelog entry first.`);
}
const vsix = path.join(root, `${pkg.name}-${pkg.version}.vsix`);
if (existsSync(vsix) && process.env.ASCEND_REPACKAGE !== '1') {
  problems.push(`${path.basename(vsix)} already exists. Bump the version for a new release, or set ASCEND_REPACKAGE=1 to rebuild this exact version on purpose.`);
}

if (problems.length) {
  for (const p of problems) console.error(`[release] ${p}`);
  process.exit(1);
}
console.log(`[release] packaging ${pkg.name} ${pkg.version}`);
