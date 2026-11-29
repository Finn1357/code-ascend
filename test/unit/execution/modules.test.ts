/** ES modules in missions and multi-file TypeScript (milestone 2.6 part 2, ADR 0011) — conversion and real runs. */
import path from 'node:path';
import { promises as fsp } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { toCommonJs } from '../../../src/core/analysis/modules';
import type { TestCase } from '../../../src/core/content/schema';
import type { CodeExecutor } from '../../../src/core/execution/harnessExecutor';
import type { RuntimeInfo } from '../../../src/core/execution/runtimeInfo';
import { findNode, nodeExecutor, typescriptExecutor } from '../../helpers/node';
import { tempDir } from '../../helpers/python';

const node = await findNode();
let dir = '';
let n = 0;

beforeAll(async () => {
  dir = await tempDir('modules');
});
afterAll(async () => {
  await fsp.rm(dir, { recursive: true, force: true });
});

const lines = (s: string) => s.split('\n').length;

describe('toCommonJs', () => {
  it('leaves plain scripts untouched', () => {
    const src = 'function f() {\n  return 1;\n}\n';
    expect(toCommonJs(src)).toEqual({ ok: true, code: src, isModule: false });
  });

  it('rewrites every import/export form without moving lines', () => {
    const src = [
      "import { a, b as c } from './x';",
      "import d from './y';",
      "import * as ns from './z';",
      "import './side';",
      'export function f() {',
      '  return a + c + d + ns.k;',
      '}',
      'export const g = 1, { h } = { h: 2 };',
      'const local = 3;',
      'export { local as renamed };',
      "export { q } from './x';",
      "export * from './w';",
      'export default class Thing {}',
      '',
    ].join('\n');
    const r = toCommonJs(src);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.isModule).toBe(true);
    const out = r.code.split('\n');
    // every original statement stays on its line; exports are assigned on one extra line at the end
    expect(out[0]).toBe('const __ascend_m1 = require("./x"); const { a, "b": c } = __ascend_m1;');
    expect(out[1]).toContain('const d = ((m) => (m && Object.prototype.hasOwnProperty.call(m, "default") ? m.default : m))(require("./y"));');
    expect(out[2]).toBe('const ns = require("./z");');
    expect(out[3]).toBe('require("./side");');
    expect(out[4]).toBe('function f() {');
    expect(out[7]).toBe('const g = 1, { h } = { h: 2 };');
    expect(out[10]).toContain('get: () => require("./x")["q"]');
    expect(out[11]).toBe('Object.assign(module.exports, require("./w"));');
    expect(out[12]).toBe('class Thing {}');
    expect(lines(r.code)).toBe(lines(src) + 1);
    expect(out.at(-2)).toBe('module.exports.f = f; module.exports.g = g; module.exports.h = h; module.exports["renamed"] = local; module.exports.default = Thing;');
  });

  it('keeps multi-line imports on the same lines', () => {
    const src = "import {\n  a,\n  b,\n} from './x';\nconsole.log(a, b);\n";
    const r = toCommonJs(src);
    expect(r.ok && r.code.split('\n')[4]).toBe('console.log(a, b);');
  });

  it('explains module features the harness cannot provide', () => {
    for (const [src, msg] of [
      ['export const x = 1;\nconsole.log(import.meta.url);\n', /import\.meta/],
      ["export const x = 1;\nconst m = await import('./x');\n", /Dynamic `import\(\)`/],
      ['export const x = 1;\nawait Promise.resolve();\n', /Top-level `await`/],
    ] as const) {
      const r = toCommonJs(src);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.syntax.message).toMatch(msg);
    }
  });
});

async function run(exec: CodeExecutor, runtime: RuntimeInfo, files: Record<string, string>, main: string, tests: Partial<TestCase>[], mutation?: { module: string; subjects: { id: string; code: string }[] }) {
  const sub = path.join(dir, `case-${++n}`);
  await fsp.mkdir(sub, { recursive: true });
  for (const [name, code] of Object.entries(files)) await fsp.writeFile(path.join(sub, name), code, 'utf8');
  const full = tests.map((t, i) => ({ id: `t${i}`, name: `t${i}`, hidden: false, args: [], kwargs: {}, compare: 'exact', ...t }) as TestCase);
  return exec.runTests(runtime, { solutionPath: path.join(sub, main), tests: full, quality: [], bonus: [], ...(mutation ? { mutation } : {}) });
}

describe.skipIf(!node)('JavaScript ES modules across files', () => {
  it('imports named and default exports from sibling modules', async () => {
    const o = await run(
      nodeExecutor(path.join(dir, 'runs')),
      node!,
      {
        'app.js': "import price, { TAX } from './pricing.js';\nimport { fmt } from './format';\nexport function total(n) {\n  return fmt(price(n) * (1 + TAX));\n}\n",
        'pricing.js': 'export const TAX = 0.5;\nexport default function price(n) {\n  return n * 2;\n}\n',
        'format.js': 'export const fmt = (v) => `${v.toFixed(1)} cr`;\n',
      },
      'app.js',
      [{ kind: 'call', function: 'total', args: [3], expected: '9.0 cr' }],
    );
    expect(o.result?.tests.map((t) => [t.status, t.message])).toEqual([['passed', undefined]]);
  });

  it('reports a syntax error in a sibling with its file name', async () => {
    const o = await run(nodeExecutor(path.join(dir, 'runs')), node!, { 'app.js': "import { x } from './bad';\nexport const y = x;\n", 'bad.js': 'export const x = ;\n' }, 'app.js', [{ kind: 'call', function: 'y', expected: 1 }]);
    expect(o.result?.status).toBe('syntax-error');
    expect(o.result?.syntax?.message).toMatch(/^bad\.js line 1:/);
    expect(o.result?.syntax?.line).toBeNull();
  });
});

describe.skipIf(!node)('TypeScript projects', () => {
  const ts = () => typescriptExecutor(path.join(dir, 'runs'));

  it('type-checks imports across files and runs the project', async () => {
    const files = {
      'main.ts': "import { type Crate, weigh } from './crates';\nexport function heaviest(items: Crate[]): string {\n  return items.reduce((a, b) => (weigh(b) > weigh(a) ? b : a)).id;\n}\n",
      'crates.ts': 'export interface Crate {\n  id: string;\n  kg: number;\n}\nexport function weigh(c: Crate): number {\n  return c.kg;\n}\n',
    };
    const ok = await run(ts(), node!, files, 'main.ts', [{ kind: 'call', function: 'heaviest', args: [[{ id: 'a', kg: 1 }, { id: 'b', kg: 3 }]], expected: 'b' }]);
    expect(ok.result?.tests[0]?.status).toBe('passed');
    expect(ok.result?.quality[0]).toMatchObject({ rule: 'typecheck', passed: true });

    // a wrong type in the *other* file is reported with that file's name and no main-file line
    const broken = await run(ts(), node!, { ...files, 'crates.ts': files['crates.ts'].replace('return c.kg;', 'return c.id;') }, 'main.ts', [
      { kind: 'call', function: 'heaviest', args: [[{ id: 'a', kg: 1 }]], expected: 'a' },
    ]);
    const typecheck = broken.result?.quality[0];
    expect(typecheck?.passed).toBe(false);
    expect(typecheck?.message).toMatch(/crates\.ts line 6: TS2322/);
    expect(typecheck?.line).toBeNull();
  });

  it('applies the rules of Node type stripping: type-only imports and erasable syntax', async () => {
    const files = { 'main.ts': "import { Crate } from './crates.ts';\nexport const id = (c: Crate): string => c.id;\n", 'crates.ts': 'export interface Crate {\n  id: string;\n}\n' };
    const typeImport = await run(ts(), node!, files, 'main.ts', [{ kind: 'call', function: 'id', args: [{ id: 'a' }], expected: 'a' }]);
    expect(typeImport.result?.quality[0]?.message).toMatch(/TS1484/);
    const fixed = await run(ts(), node!, { ...files, 'main.ts': files['main.ts'].replace('import {', 'import type {') }, 'main.ts', [{ kind: 'call', function: 'id', args: [{ id: 'a' }], expected: 'a' }]);
    expect(fixed.result?.quality[0]).toMatchObject({ rule: 'typecheck', passed: true });
    expect(fixed.result?.tests[0]?.status).toBe('passed');
    const enumFile = await run(ts(), node!, { 'main.ts': 'enum Mode {\n  On,\n}\nexport const on = (): number => Mode.On;\n' }, 'main.ts', [{ kind: 'call', function: 'on', expected: 0 }]);
    expect(enumFile.result?.status === 'syntax-error' || /TS1294/.test(enumFile.result?.quality[0]?.message ?? '')).toBe(true);
  });

  it('flags an import of something the other file does not export', async () => {
    const o = await run(ts(), node!, { 'main.ts': "import { missing } from './util';\nexport const x = 1;\n", 'util.ts': 'export const present = 1;\n' }, 'main.ts', [{ kind: 'call', function: 'x', expected: 1 }]);
    expect(o.result?.quality[0]?.message).toMatch(/TS2305/);
  });

  it('runs TypeScript test writing against erased mutants', async () => {
    const subject = 'function clamp(n: number, lo: number, hi: number): number {\n  return Math.min(hi, Math.max(lo, n));\n}\n';
    const mutant = 'function clamp(n: number, lo: number, hi: number): number {\n  return Math.min(hi, n);\n}\n';
    const tests = "test('lower bound', () => {\n  assert.equal(clamp(-5, 0, 10), 0);\n});\ntest('inside', () => {\n  assert.equal(clamp(5, 0, 10), 5);\n});\n";
    const o = await run(ts(), node!, { 'clamp-tests.ts': tests, 'clamp.ts': subject }, 'clamp-tests.ts', [], {
      module: 'clamp',
      subjects: [
        { id: 'reference', code: subject },
        { id: 'mutant:no-lower', code: mutant },
      ],
    });
    expect(o.result?.quality[0]).toMatchObject({ rule: 'typecheck', passed: true });
    expect(o.result?.testFunctions).toEqual(['lower bound', 'inside']);
    expect(o.result?.tests.map((t) => [t.id, t.status])).toEqual([
      ['reference', 'passed'],
      ['mutant:no-lower', 'passed'],
    ]);
    // tests that call the code under test with wrong types fail the type check
    const typed = await run(ts(), node!, { 'clamp-tests.ts': "test('x', () => {\n  assert.equal(clamp('5', 0, 10), 5);\n});\n", 'clamp.ts': subject }, 'clamp-tests.ts', [], {
      module: 'clamp',
      subjects: [{ id: 'reference', code: subject }],
    });
    expect(typed.result?.quality[0]?.passed).toBe(false);
  });
});
