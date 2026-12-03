/**
 * Authoring helper (not part of the suite): fills "?fill" placeholders with REAL output.
 * - lesson Markdown: a runnable block followed by ```output\n?fill\n``` gets the real stdout
 * - challenge.json: "expected": "?fill" (predict-output) and "evidence.stdout": "?fill" (debug-detective)
 * Runs through the same executors as test/content, so nothing is typed in by hand.
 *
 * Usage: npm run content:fill (shipped packs) or npm run drafts:fill (content/drafts) — then review the diff and run npm run test:content, which checks every
 * output again independently. Not part of `npm test` (see vitest.authoring.config.mts).
 */
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { it } from 'vitest';
import { LANGUAGE_INFO, languageForFence, type LanguageId } from '../../src/core/content/languages';
import type { CodeExecutor } from '../../src/core/execution/harnessExecutor';
import { findNode, nodeExecutor, typescriptExecutor } from '../helpers/node';
import { findJava, javaExecutor } from '../helpers/java';
import { CONTENT_ROOT, executor as pythonExecutor, findPython, tempDir } from '../helpers/python';

async function walk(dir: string, out: string[] = []): Promise<string[]> {
  for (const e of await fsp.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p, out);
    else if (e.name.endsWith('.md') || e.name === 'challenge.json') out.push(p);
  }
  return out;
}

it('fills placeholders with real output', async () => {
  const dir = await tempDir('fill');
  const node = await findNode();
  const python = await findPython();
  const java = await findJava();
  const exec = (l: LanguageId): CodeExecutor =>
    l === 'python' ? pythonExecutor(dir) : l === 'java' ? javaExecutor(dir) : l === 'typescript' ? typescriptExecutor(dir) : nodeExecutor(dir);
  const runtime = (l: LanguageId) => {
    const found = l === 'python' ? python : l === 'java' ? java : l === 'typescript' && node ? { ...node, language: 'typescript' as const } : node;
    if (!found) throw new Error(`no ${l} runtime on this machine — outputs can only come from a real run`);
    return found;
  };
  let n = 0;
  const run = async (language: LanguageId, code: string, stdin?: string) => {
    const sub = path.join(dir, `f${++n}`);
    await fsp.mkdir(sub, { recursive: true });
    const file = path.join(sub, `snippet${LANGUAGE_INFO[language].extension}`);
    await fsp.writeFile(file, code, 'utf8');
    const o = await exec(language).runProgram(runtime(language), file, stdin);
    if (o.result?.syntax) throw new Error(`syntax error in snippet: ${JSON.stringify(o.result.syntax)}\n${code}`);
    return { stdout: o.result?.run?.stdout ?? '', error: o.result?.run?.error };
  };
  const report: string[] = [];
  for (const file of await walk(CONTENT_ROOT)) {
    const text = await fsp.readFile(file, 'utf8');
    if (!text.includes('?fill')) continue;
    const packLanguage: LanguageId = file.includes('python-core') ? 'python' : file.includes('typescript-core') ? 'typescript' : file.includes('java-core') ? 'java' : 'javascript';
    if (file.endsWith('.md')) {
      const re = /```([\w+-]+) run\n((?:(?!\n```)[\s\S])*?)\n```\n\n```output\n\?fill\n```/g;
      let out = '';
      let last = 0;
      for (const m of text.matchAll(re)) {
        const language = languageForFence(m[1]!) ?? packLanguage;
        const r = await run(language, m[2]!);
        if (r.error) report.push(`${file}: block raised ${r.error.type}: ${r.error.message}`);
        out += text.slice(last, m.index) + `\`\`\`${m[1]} run\n${m[2]}\n\`\`\`\n\n\`\`\`output\n${r.stdout.replace(/\n$/, '')}\n\`\`\``;
        last = m.index! + m[0].length;
      }
      out += text.slice(last);
      await fsp.writeFile(file, out, 'utf8');
      report.push(`filled ${file}`);
    } else {
      const c = JSON.parse(text);
      const folder = path.dirname(file);
      if (c.expected === '?fill' && c.snippet) {
        const r = await run(packLanguage, await fsp.readFile(path.join(folder, c.snippet), 'utf8'), c.stdin);
        c.expected = r.stdout;
        report.push(`filled predict ${file}${r.error ? ` (raised ${r.error.type})` : ''}`);
      }
      if (c.evidence?.stdout === '?fill') {
        const r = await run(packLanguage, await fsp.readFile(path.join(folder, c.snippet), 'utf8'), c.evidence.stdin);
        c.evidence.stdout = r.stdout;
        if (r.error) c.evidence.error = `${r.error.type}: ${r.error.message}`;
        report.push(`filled evidence ${file}`);
      }
      await fsp.writeFile(file, `${JSON.stringify(c, null, 2)}\n`, 'utf8');
    }
  }
  await fsp.rm(dir, { recursive: true, force: true });
  console.log(report.length ? report.join('\n') : 'no ?fill placeholders found');
}, 300000);
