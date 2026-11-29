/** Enforces the layering rules from ARCHITECTURE.md and i18n completeness. */
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { de, en } from '../../src/webview/strings';
import { ROOT } from '../helpers/python';

async function files(dir: string, ext: RegExp): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await fsp.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await files(full, ext)));
    else if (ext.test(entry.name)) out.push(full);
  }
  return out;
}

const imports = (source: string) => [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!);

describe('layering', () => {
  it('core never imports vscode, React or the extension/webview layers', async () => {
    for (const file of await files(path.join(ROOT, 'src/core'), /\.ts$/)) {
      const bad = imports(await fsp.readFile(file, 'utf8')).filter((i) => i === 'vscode' || i.startsWith('react') || /\/(extension|webview)\//.test(i));
      expect(bad, path.relative(ROOT, file)).toEqual([]);
    }
  });

  it('shared code has no Node or VS Code dependencies', async () => {
    for (const file of await files(path.join(ROOT, 'src/shared'), /\.ts$/)) {
      const bad = imports(await fsp.readFile(file, 'utf8')).filter((i) => i === 'vscode' || i.startsWith('node:'));
      expect(bad, path.relative(ROOT, file)).toEqual([]);
    }
  });

  it('the webview never imports Node APIs, vscode or the execution engine', async () => {
    for (const file of await files(path.join(ROOT, 'src/webview'), /\.tsx?$/)) {
      const bad = imports(await fsp.readFile(file, 'utf8')).filter(
        (i) => i === 'vscode' || i.startsWith('node:') || i.includes('core/execution') || i.includes('core/storage/store') || i.endsWith('nodeFs'),
      );
      expect(bad, path.relative(ROOT, file)).toEqual([]);
    }
  });

  it('the webview never renders raw HTML', async () => {
    for (const file of await files(path.join(ROOT, 'src/webview'), /\.tsx?$/)) {
      const source = await fsp.readFile(file, 'utf8');
      expect(source.includes('dangerouslySetInnerHTML') || /\.innerHTML\s*=/.test(source), path.relative(ROOT, file)).toBe(false);
    }
  });
});

describe('i18n', () => {
  it('German covers every English key', () => {
    expect(Object.keys(en).filter((k) => !(k in de))).toEqual([]);
    expect(Object.keys(de).filter((k) => !(k in en))).toEqual([]);
  });

  it('every static t("…") key used in the webview exists', async () => {
    const missing: string[] = [];
    for (const file of await files(path.join(ROOT, 'src/webview'), /\.tsx$/)) {
      const source = await fsp.readFile(file, 'utf8');
      for (const m of source.matchAll(/\bt\(\s*'([a-zA-Z0-9_.-]+)'/g)) if (!(m[1]! in en)) missing.push(`${path.basename(file)}: ${m[1]}`);
    }
    expect(missing).toEqual([]);
  });

  it('dynamic key families are complete', () => {
    const families = [
      ['status.', ['locked', 'available', 'in-progress', 'completed', 'skipped', 'mastered']],
      ['type.', ['lesson', 'write-code', 'complete-code', 'fix-bug', 'refactor', 'algorithm', 'optimize', 'predict-output', 'quiz', 'boss', 'project', 'code-review', 'debug-detective', 'test-writing', 'broken-system']],
      ['cr.cat.', ['bug', 'security', 'performance', 'readability', 'error-handling']],
      ['modes.kind.', ['trial', 'collection', 'planned']],
      ['weekly.obj.', ['missions', 'lessons', 'solo', 'memory-sync', 'field-ops', 'trial']],
      ['tier.', ['guided', 'semi-guided', 'independent', 'capstone']],
      ['callout.', ['tip', 'warning', 'nexus', 'info', 'mistake', 'try']],
      ['home.quick.', ['nofit', 'locked', 'done']],
      ['competence.', ['0', '1', '2', '3', '4', '5']],
      ['rec.kind.', ['resume', 'next', 'boss', 'project', 'review', 'comeback', 'stretch', 'recap', 'placement', 'focus', 'complete']],
      ['test.', ['passed', 'failed', 'error', 'timeout', 'not-run', 'locked']],
      ['ch.status.', ['passed', 'failed', 'syntax-error', 'timeout', 'error', 'unavailable']],
    ] as const;
    for (const [prefix, keys] of families) for (const k of keys) expect(en, `${prefix}${k}`).toHaveProperty([`${prefix}${k}`]);
  });
});
