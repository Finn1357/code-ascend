/** TypeScript: strict type check, position-preserving erasure and real execution through the Node harness. */
import path from 'node:path';
import { promises as fsp } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { analyzeTypeScript, eraseTypeScript, typeCheck } from '../../../src/core/analysis/typescript';
import type { QualityRule, TestCase } from '../../../src/core/content/schema';
import type { RuntimeInfo } from '../../../src/core/execution/runtimeInfo';
import { findNode, typescriptExecutor } from '../../helpers/node';
import { tempDir } from '../../helpers/python';

const node = await findNode();
const runtime: RuntimeInfo | null = node && { ...node, language: 'typescript' };
let dir = '';
let n = 0;

beforeAll(async () => {
  dir = await tempDir('ts');
});
afterAll(async () => {
  await fsp.rm(dir, { recursive: true, force: true });
});

async function run(code: string, tests: Partial<TestCase>[], quality: QualityRule[] = []) {
  const sub = path.join(dir, `case-${++n}`);
  await fsp.mkdir(sub, { recursive: true });
  const file = path.join(sub, 'mission.ts');
  await fsp.writeFile(file, code, 'utf8');
  const full = tests.map((t, i) => ({ id: `t${i}`, name: `t${i}`, hidden: false, args: [], kwargs: {}, compare: 'exact', ...t }) as TestCase);
  return typescriptExecutor(path.join(dir, 'runs')).runTests(runtime!, { solutionPath: file, tests: full, quality, bonus: [] });
}

describe('typeCheck', () => {
  it('accepts well-typed code using the harness globals', () => {
    const r = typeCheck('interface Drone { id: string; battery: number }\nconst d: Drone = { id: "D-7", battery: 80 };\nconsole.log(d.id, structuredClone(d).battery);\n');
    expect(r.errors).toEqual([]);
  });

  it('reports strict-mode errors with line numbers', () => {
    const r = typeCheck('function len(s: string): number {\n  return s.length;\n}\nconst n: number = "seven";\nlen(42);\nconst maybe: string | undefined = undefined;\nmaybe.length;\n');
    expect(r.errors.map((e) => [e.line, e.code])).toEqual([
      [4, 2322],
      [5, 2345],
      [7, 18048],
    ]);
  });

  it('flags implicit any (strict) and unknown names', () => {
    const r = typeCheck('function twice(x) {\n  return x * 2;\n}\nconsole.log(missing);\n');
    expect(r.errors.map((e) => e.code)).toEqual([7006, 2304]);
  });

  it('has no DOM globals (mission code runs in Node)', () => {
    expect(typeCheck('document.title;\n').errors.map((e) => e.code)).toEqual([2584]);
  });
});

describe('eraseTypeScript', () => {
  it('removes types but keeps every position', () => {
    const source = 'type Id = string;\nconst a: Id = "x";\nfunction f<T>(v: T): T {\n  return v!;\n}\n';
    const erased = eraseTypeScript(source);
    expect('js' in erased).toBe(true);
    if ('js' in erased) {
      expect(erased.js.length).toBe(source.length);
      expect(erased.js.split('\n').length).toBe(source.split('\n').length);
      expect(erased.js).not.toMatch(/: Id|<T>/);
    }
  });

  it('rejects non-erasable syntax with a helpful message and the line', () => {
    const erased = eraseTypeScript('const ok = 1;\nenum Mode { On, Off }\n');
    expect('syntax' in erased && erased.syntax).toMatchObject({ type: 'UnsupportedSyntax', line: 2 });
    if ('syntax' in erased) expect(erased.syntax.message).toMatch(/union of string literals/);
  });

  it('reports parse errors as syntax errors', () => {
    const erased = eraseTypeScript('const x: number = ;\n');
    expect('syntax' in erased && erased.syntax.line).toBe(1);
  });
});

describe('analyzeTypeScript quality rules', () => {
  it('puts the typecheck result first and evaluates JS rules on the erased code', () => {
    const report = analyzeTypeScript('var total: number = 0;\nconst ok = total == 0;\nfunction f(x: any): any { return x; }\n', [{ rule: 'no-var' }, { rule: 'strict-equality' }, { rule: 'no-any' }], [
      { id: 'b', rule: { rule: 'require-function', name: 'f' } },
    ]);
    expect(report.quality.map((q) => [q.rule, q.passed, q.line])).toEqual([
      ['typecheck', true, null],
      ['no-var', false, 1],
      ['strict-equality', false, 2],
      ['no-any', false, 3],
    ]);
    expect(report.bonus).toMatchObject([{ id: 'b', passed: true }]);
  });

  it('reports type errors as a failed typecheck', () => {
    const report = analyzeTypeScript('const n: number = "x";\nconst m: number = "y";\n', [], []);
    expect(report.quality[0]).toMatchObject({ rule: 'typecheck', passed: false, line: 1 });
    expect(report.quality[0]?.message).toMatch(/TS2322.*\+1 more/);
  });
});

describe.skipIf(!runtime)('TypeScript execution', () => {
  it('runs erased code in the Node harness and keeps error lines of the .ts file', async () => {
    const o = await run('interface Box { value: number }\n\nfunction open(box: Box | null): number {\n  return box!.value;\n}\nconst double = (x: number): number => x * 2;\n', [
      { kind: 'call', function: 'double', args: [21], expected: 42 },
      { kind: 'call', function: 'open', args: [null], expected: 1 },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'error']);
    expect(o.result?.tests[1]?.error?.line).toBe(4);
    expect(o.result?.quality[0]).toMatchObject({ rule: 'typecheck', passed: true });
  });

  it('still runs the tests when there are type errors, but the typecheck fails', async () => {
    const o = await run('function add(a: number, b: number): number {\n  return a + b;\n}\nconst label: string = add(1, 2);\n', [{ kind: 'call', function: 'add', args: [1, 2], expected: 3 }]);
    expect(o.result?.tests[0]?.status).toBe('passed');
    expect(o.result?.quality[0]).toMatchObject({ rule: 'typecheck', passed: false, line: 4 });
  });

  it('reports unsupported syntax before running anything', async () => {
    const o = await run('enum Level { Low, High }\n', [{ kind: 'expr', expr: '1', expected: 1 }]);
    expect(o.result?.status).toBe('syntax-error');
    expect(o.durationMs).toBe(0);
  });

  it('runs programs in run mode', async () => {
    const sub = path.join(dir, 'prog');
    await fsp.mkdir(sub, { recursive: true });
    const file = path.join(sub, 'p.ts');
    await fsp.writeFile(file, 'const crew: string[] = ["Ada", "Lin"];\nconsole.log(crew.map((c: string) => c.toUpperCase()).join(" + "));\n', 'utf8');
    const o = await typescriptExecutor(path.join(dir, 'runs')).runProgram(runtime!, file, undefined);
    expect(o.result?.run?.stdout).toBe('ADA + LIN\n');
  });
});
