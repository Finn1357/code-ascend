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
    // every original statement stays on its line; exports become getters on one extra line at the end
    // (no export manifest here: `export * from` makes the list of names unknown before run time)
    expect(out[0]).toMatch(/^const __ascend_m1 = require\("\.\/x"\); \(\(m, names\) => \{ .*\}\)\(__ascend_m1, \["a","b"\]\); const \{ a, "b": c \} = __ascend_m1;$/);
    expect(out[1]).toContain('const d = ((m) => (m && Object.prototype.hasOwnProperty.call(m, "default") ? m.default : m))(__ascend_m2);');
    expect(out[2]).toBe('const __ascend_m3 = require("./z"); const ns = __ascend_m3;');
    expect(out[3]).toBe('require("./side");');
    expect(out[4]).toBe('function f() {');
    // references to named imports read the exporter's current value (live bindings)
    expect(out[5]).toBe('  return __ascend_m1.a + __ascend_m1.b + d + ns.k;');
    expect(out[7]).toBe('const g = 1, { h } = { h: 2 };');
    expect(out[10]).toContain('get: () => require("./x")["q"]');
    expect(out[11]).toContain('Object.defineProperty(module.exports, k, { enumerable: true, configurable: true, get: () => m[k] })');
    expect(out[12]).toBe('class Thing {}');
    expect(lines(r.code)).toBe(lines(src) + 1);
    const trailer = out.at(-2)!;
    for (const [name, expr] of [['f', 'f'], ['g', 'g'], ['h', 'h'], ['renamed', 'local'], ['default', 'Thing']]) {
      expect(trailer).toContain(`Object.defineProperty(module.exports, "${name}", { enumerable: true, configurable: true, get: () => ${expr} });`);
    }
  });

  it('keeps multi-line imports on the same lines', () => {
    const src = "import {\n  a,\n  b,\n} from './x';\nconsole.log(a, b);\n";
    const r = toCommonJs(src);
    expect(r.ok && r.code.split('\n')[4]).toBe('console.log(__ascend_m1.a, __ascend_m1.b);');
  });

  it('rewrites only real references to an import — shadowing, properties and labels stay', () => {
    const src = [
      "import { count, label } from './c.js';",
      'const o = { count, label: 1, [label]: 2 };',
      'o.count = count;',
      'function f(count) { return count + label; }',
      'const g = () => { const label = 2; return label; };',
      'for (const count of [1]) console.log(count);',
      'try { x(); } catch (count) { console.log(count); }',
      'class K { count() { return count; } }',
      'export { count as total };',
      '',
    ].join('\n');
    const r = toCommonJs(src);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const out = r.code.split('\n');
    expect(out[1]).toBe('const o = { count: __ascend_m1.count, label: 1, [__ascend_m1.label]: 2 };');
    expect(out[2]).toBe('o.count = __ascend_m1.count;');
    expect(out[3]).toBe('function f(count) { return count + __ascend_m1.label; }');
    expect(out[4]).toBe('const g = () => { const label = 2; return label; };');
    expect(out[5]).toBe('for (const count of [1]) console.log(count);');
    expect(out[6]).toBe('try { x(); } catch (count) { console.log(count); }');
    expect(out[7]).toBe('class K { count() { return __ascend_m1.count; } }');
    // the export list is removed as a whole (no partial rewrite inside it); the getter line follows the last statement
    expect(out[8]).toMatch(/^Object\.defineProperty\(module\.exports, "total"/);
    expect(out.at(-2)).toContain('"total", { enumerable: true, configurable: true, get: () => __ascend_m1.count }');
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

  it('keeps imports live: an exported counter changes for the importer, as in real ES modules', async () => {
    const o = await run(
      nodeExecutor(path.join(dir, 'runs')),
      node!,
      {
        'app.js': "import { count, inc } from './counter.js';\nimport * as counter from './counter.js';\nexport function demo() {\n  inc();\n  inc();\n  return [count, counter.count];\n}\n",
        'counter.js': 'export let count = 0;\nexport function inc() {\n  count += 1;\n}\n',
      },
      'app.js',
      [{ kind: 'call', function: 'demo', expected: [2, 2] }],
    );
    // the harness compared the returned [count, counter.count] with [2, 2] — a copied binding would give [0, 2]
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed']);
  });

  it('reports an import of a name the other module does not export — at the import line, like Node', async () => {
    const files = {
      'app.js': "// shop\nimport { formatPrice } from './format.js';\nexport const show = (n) => formatPrice(n);\n",
      'format.js': 'export default function formatPrice(n) {\n  return `${n.toFixed(2)} cr`;\n}\n',
    };
    const wrong = await run(nodeExecutor(path.join(dir, 'runs')), node!, files, 'app.js', [{ kind: 'call', function: 'show', args: [2], expected: '2.00 cr' }]);
    const t = wrong.result?.tests[0];
    expect(t?.status).toBe('error');
    expect(t?.message).toBe("SyntaxError: The requested module './format.js' does not provide an export named 'formatPrice'");
    expect(t?.error?.line).toBe(2);
    // the default import works, and so does a module whose names are all exported
    const fixed = await run(nodeExecutor(path.join(dir, 'runs')), node!, { ...files, 'app.js': files['app.js'].replace('{ formatPrice }', 'formatPrice') }, 'app.js', [
      { kind: 'call', function: 'show', args: [2], expected: '2.00 cr' },
    ]);
    expect(fixed.result?.tests[0]?.status).toBe('passed');
  });

  it('resolves a circular import once both modules have run', async () => {
    const o = await run(
      nodeExecutor(path.join(dir, 'runs')),
      node!,
      {
        'main.js': "import { isEven } from './even.js';\nexport const check = (n) => isEven(n);\n",
        'even.js': "import { isOdd } from './odd.js';\nexport function isEven(n) {\n  return n === 0 ? true : isOdd(n - 1);\n}\n",
        'odd.js': "import { isEven } from './even.js';\nexport function isOdd(n) {\n  return n === 0 ? false : isEven(n - 1);\n}\n",
      },
      'main.js',
      [
        { kind: 'call', function: 'check', args: [10], expected: true },
        { kind: 'call', function: 'check', args: [7], expected: false },
      ],
    );
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'passed']);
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
