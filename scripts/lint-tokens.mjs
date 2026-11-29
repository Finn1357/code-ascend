// Design-token lint (DESIGN_SYSTEM.md): the webview styles itself only through `--ca-*` tokens.
// Checks
//  1. every `var(--ca-…)` used in the webview is defined in tokens.css or themes.css
//  2. every theme defines the same set of tokens (a token missing in one theme silently falls back)
//  3. no raw colours (#hex, rgb(), hsl()) outside tokens.css / themes.css, unless the line carries
//     `token-lint: allow` with a reason (e.g. a mask that must be pure black)
// Exit code 1 on any finding, so it can gate CI.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const designDir = path.join(root, 'src', 'webview', 'design');
const TOKEN_FILES = new Set(['tokens.css', 'themes.css']);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const files = walk(path.join(root, 'src', 'webview')).filter((f) => /\.(css|tsx?)$/.test(f));
const defined = new Set();
const base = new Set([...readFileSync(path.join(designDir, 'tokens.css'), 'utf8').matchAll(/(--ca-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
for (const name of TOKEN_FILES) {
  for (const m of readFileSync(path.join(designDir, name), 'utf8').matchAll(/(--ca-[a-z0-9-]+)\s*:/g)) defined.add(m[1]);
}

const problems = [];

// 1. used but undefined
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/var\((--ca-[a-z0-9-]+)/g)) {
      if (!defined.has(m[1])) problems.push(`${path.relative(root, file)}:${i + 1} uses undefined token ${m[1]}`);
    }
  });
}

// 2. themes are complete (tokens with a base value in tokens.css may be overridden selectively)
const themes = readFileSync(path.join(designDir, 'themes.css'), 'utf8');
const blocks = [...themes.matchAll(/\[data-theme='([a-z0-9-]+)'\][^{]*\{([^}]*)\}/g)].map((m) => ({
  theme: m[1],
  tokens: new Set([...m[2].matchAll(/(--ca-[a-z0-9-]+)\s*:/g)].map((x) => x[1])),
}));
const union = new Set(blocks.flatMap((b) => [...b.tokens]));
for (const b of blocks) {
  const missing = [...union].filter((t) => !b.tokens.has(t) && !base.has(t));
  if (missing.length) problems.push(`themes.css: theme "${b.theme}" does not define ${missing.join(', ')}`);
}

// 3. raw colours outside the token files
const RAW = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/;
for (const file of files.filter((f) => f.endsWith('.css') && !TOKEN_FILES.has(path.basename(f)))) {
  readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .forEach((line, i) => {
      const code = line.replace(/var\(--ca-[a-z0-9-]+,\s*#[0-9a-fA-F]{3,8}\)/g, 'var()'); // fallbacks inside var() are fine
      if (RAW.test(code) && !line.includes('token-lint: allow')) problems.push(`${path.relative(root, file)}:${i + 1} raw colour — use a --ca-* token`);
    });
}

if (problems.length) {
  for (const p of problems) console.error(`[tokens] ${p}`);
  console.error(`[tokens] ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`[tokens] ok — ${defined.size} tokens, ${blocks.length} themes, ${files.length} files checked`);
