/** The trusted Python harness, exercised for real. */
import path from 'node:path';
import { promises as fsp } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { QualityRule, TestCase } from '../../../src/core/content/schema';
import type { PythonRuntime } from '../../../src/core/execution/pythonRuntime';
import { executor, findPython, tempDir } from '../../helpers/python';

const runtime: PythonRuntime | null = await findPython();
let dir = '';
let n = 0;

beforeAll(async () => {
  dir = await tempDir('harness');
});
afterAll(async () => {
  await fsp.rm(dir, { recursive: true, force: true });
});

async function run(code: string, tests: Partial<TestCase>[], quality: QualityRule[] = [], timeoutMs = 15000) {
  const sub = path.join(dir, `case-${++n}`);
  await fsp.mkdir(sub, { recursive: true });
  const file = path.join(sub, 'solution.py');
  await fsp.writeFile(file, code, 'utf8');
  const full = tests.map((t, i) => ({ id: `t${i}`, name: `t${i}`, hidden: false, args: [], kwargs: {}, compare: 'exact', ...t }) as TestCase);
  return executor(path.join(dir, 'runs'), timeoutMs).runTests(runtime!, { solutionPath: file, tests: full, quality, bonus: [] });
}

describe.skipIf(!runtime)('python harness', () => {
  it('compares return values strictly (bool is not int, tuples equal lists)', async () => {
    const o = await run('def f(x):\n    return x\ndef t():\n    return (1, 2)\n', [
      { kind: 'call', function: 'f', args: [1], expected: true },
      { kind: 'call', function: 't', expected: [1, 2] },
      { kind: 'call', function: 'f', args: [{ a: 1 }], expected: { a: 1 } },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['failed', 'passed', 'passed']);
  });

  it('supports approx and unordered comparison', async () => {
    const o = await run('def f():\n    return 0.1 + 0.2\ndef g():\n    return [3, 1, 2]\n', [
      { kind: 'call', function: 'f', expected: 0.3, compare: 'approx' },
      { kind: 'call', function: 'f', expected: 0.3 },
      { kind: 'call', function: 'g', expected: [1, 2, 3], compare: 'unordered' },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'failed', 'passed']);
  });

  it('runs stdout tests with stdin and normalised whitespace', async () => {
    const o = await run('name = input()\nprint(f"hi {name}")   \n', [{ kind: 'stdout', stdin: 'Ada\n', expected: 'hi Ada' }]);
    expect(o.result?.tests[0]?.status).toBe('passed');
  });

  it('reports syntax errors with line numbers before running anything', async () => {
    const o = await run('def broken(:\n    pass\n', [{ kind: 'call', function: 'broken', expected: 1 }]);
    expect(o.result?.status).toBe('syntax-error');
    expect(o.result?.syntax?.line).toBe(1);
  });

  it('filters tracebacks to the learner file and reports the line', async () => {
    const o = await run('def f():\n    x = 1\n    return x / 0\n', [{ kind: 'call', function: 'f', expected: 1 }]);
    const t = o.result!.tests[0]!;
    expect(t.status).toBe('error');
    expect(t.error?.type).toBe('ZeroDivisionError');
    expect(t.error?.line).toBe(3);
    expect(t.error?.traceback).not.toContain('ascend_harness');
  });

  it('checks raised exceptions including subclasses', async () => {
    const o = await run('def f(x):\n    if x < 0:\n        raise ValueError("neg")\n    return x\n', [
      { kind: 'raises', function: 'f', args: [-1], exception: 'ValueError' },
      { kind: 'raises', function: 'f', args: [-1], exception: 'Exception' },
      { kind: 'raises', function: 'f', args: [1], exception: 'ValueError' },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'passed', 'failed']);
  });

  it('stops endless loops per test and keeps running the other tests', async () => {
    const o = await run('def spin():\n    while True:\n        pass\ndef ok():\n    return 1\n', [
      { kind: 'call', function: 'spin', expected: 1, timeoutMs: 500 },
      { kind: 'call', function: 'ok', expected: 1 },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['timeout', 'passed']);
  });

  it('aborts runaway printing without crashing the harness', async () => {
    const o = await run('def f():\n    while True:\n        print("spam" * 100)\n', [{ kind: 'call', function: 'f', expected: 1 }]);
    expect(o.result?.tests[0]?.status).toBe('error');
    expect(o.result?.tests[0]?.message).toMatch(/Output limit/);
  });

  it('isolates module state between tests', async () => {
    const o = await run('items = []\ndef add(x):\n    items.append(x)\n    return len(items)\n', [
      { kind: 'call', function: 'add', args: [1], expected: 1 },
      { kind: 'call', function: 'add', args: [2], expected: 1 },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'passed']);
  });

  it('evaluates AST quality rules', async () => {
    const o = await run('def f(xs):\n    for x in xs:\n        try:\n            pass\n        except:\n            pass\n    return eval("1")\n', [], [
      { rule: 'forbid-node', node: 'For' },
      { rule: 'no-bare-except' },
      { rule: 'forbid-call', name: 'eval' },
      { rule: 'require-node', node: 'ListComp' },
      { rule: 'max-nesting', max: 1 },
      { rule: 'require-function', name: 'f' },
    ]);
    expect(o.result?.quality.map((q) => q.passed)).toEqual([false, false, false, false, false, true]);
    expect(o.result?.quality[0]?.line).toBe(2);
  });

  it('flags correct but too slow solutions', async () => {
    const o = await run('import time\ndef slow():\n    time.sleep(0.3)\n    return 1\n', [{ kind: 'call', function: 'slow', expected: 1, maxMs: 50 }]);
    expect(o.result?.tests[0]?.status).toBe('failed');
    expect(o.result?.tests[0]?.message).toMatch(/too slow/);
  });

  it('runs programs in run mode with stdin', async () => {
    const sub = path.join(dir, 'prog');
    await fsp.mkdir(sub, { recursive: true });
    const file = path.join(sub, 'p.py');
    await fsp.writeFile(file, 'print(input()[::-1])\n', 'utf8');
    const o = await executor(path.join(dir, 'runs')).runProgram(runtime!, file, 'dnocsa\n');
    expect(o.result?.run?.stdout).toBe('ascond\n');
  });

  it('does not leak secrets from the parent environment', async () => {
    process.env.ASCEND_TEST_SECRET = 'top-secret';
    const o = await run('import os\ndef f():\n    return os.environ.get("ASCEND_TEST_SECRET")\n', [{ kind: 'call', function: 'f', expected: null }]);
    delete process.env.ASCEND_TEST_SECRET;
    expect(o.result?.tests[0]?.status).toBe('passed');
  });
});
