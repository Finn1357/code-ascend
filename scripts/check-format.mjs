#!/usr/bin/env node
/**
 * Formatting check (milestone 2.6 part 2): the rules of .editorconfig, enforced for tracked text files.
 * - LF line endings (Windows checkouts with CRLF once broke content tests, see .gitattributes)
 * - a final newline, no trailing whitespace, no tab indentation in code
 *
 * Usage: node scripts/check-format.mjs [--fix]   (--fix rewrites line endings, trailing spaces and the final newline)
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const fix = process.argv.includes('--fix');
const TEXT = /\.(ts|tsx|js|mjs|cjs|py|json|css|md|html|yml|yaml)$/;
// Markdown uses two trailing spaces as a hard line break; generated lock files are not ours to format.
const SKIP = [/^package-lock\.json$/, /(^|\/)node_modules\//, /^dist\//, /^out\//];
const NO_TABS = /\.(ts|tsx|js|mjs|cjs|py|json|css)$/;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => f && TEXT.test(f) && !SKIP.some((re) => re.test(f)));

const problems = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue; // deleted in the working tree
  }
  const issues = [];
  if (text.includes('\r')) issues.push('CRLF line endings');
  if (text.length > 0 && !text.endsWith('\n')) issues.push('no final newline');
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const trailing = file.endsWith('.md') ? [] : lines.flatMap((l, i) => (/[ \t]+$/.test(l) ? [i + 1] : []));
  if (trailing.length) issues.push(`trailing whitespace on line ${trailing.slice(0, 5).join(', ')}${trailing.length > 5 ? ' …' : ''}`);
  const tabs = NO_TABS.test(file) ? lines.flatMap((l, i) => (/^\t/.test(l) ? [i + 1] : [])) : [];
  if (tabs.length) issues.push(`tab indentation on line ${tabs.slice(0, 5).join(', ')}${tabs.length > 5 ? ' …' : ''}`);
  if (!issues.length) continue;
  if (fix) {
    const fixed = lines.map((l) => (file.endsWith('.md') ? l : l.replace(/[ \t]+$/, ''))).join('\n').replace(/\n*$/, '\n');
    writeFileSync(file, fixed, 'utf8');
  }
  problems.push(`${file}: ${issues.join('; ')}`);
}

if (problems.length) {
  console.error(`${fix ? 'Fixed' : 'Formatting problems in'} ${problems.length} file(s):\n  ${problems.join('\n  ')}`);
  if (!fix) {
    console.error('\nRun `node scripts/check-format.mjs --fix` to repair line endings, trailing whitespace and final newlines.');
    process.exit(1);
  }
} else {
  console.log(`format: ${files.length} files OK`);
}
