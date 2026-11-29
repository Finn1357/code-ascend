/** The trusted Node harness, exercised for real (mirrors harness.test.ts for Python). */
import path from 'node:path';
import { promises as fsp } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { QualityRule, TestCase } from '../../../src/core/content/schema';
import { embeddedNodeCandidate, detectNode, nodeCandidates } from '../../../src/core/execution/nodeRuntime';
import { LocalProcessRunner } from '../../../src/core/execution/processRunner';
import type { RuntimeInfo } from '../../../src/core/execution/runtimeInfo';
import { findNode, nodeExecutor } from '../../helpers/node';
import { tempDir } from '../../helpers/python';

const runtime: RuntimeInfo | null = await findNode();
let dir = '';
let n = 0;

beforeAll(async () => {
  dir = await tempDir('node-harness');
});
afterAll(async () => {
  await fsp.rm(dir, { recursive: true, force: true });
});

async function write(code: string, name = 'solution.js'): Promise<string> {
  const sub = path.join(dir, `case-${++n}`);
  await fsp.mkdir(sub, { recursive: true });
  const file = path.join(sub, name);
  await fsp.writeFile(file, code, 'utf8');
  return file;
}

async function run(code: string, tests: Partial<TestCase>[], quality: QualityRule[] = [], timeoutMs = 15000) {
  const file = await write(code);
  const full = tests.map((t, i) => ({ id: `t${i}`, name: `t${i}`, hidden: false, args: [], kwargs: {}, compare: 'exact', ...t }) as TestCase);
  return nodeExecutor(path.join(dir, 'runs'), timeoutMs).runTests(runtime!, { solutionPath: file, tests: full, quality, bonus: [] });
}

describe('node runtime detection', () => {
  it('finds a Node runtime for the test process', () => {
    expect(runtime).not.toBeNull();
    expect(runtime?.language).toBe('javascript');
  });

  it('prefers a configured path and otherwise falls back to the embedded runtime', () => {
    const embedded = embeddedNodeCandidate('/opt/code/code');
    expect(nodeCandidates('/usr/bin/node', embedded)).toEqual([{ command: '/usr/bin/node', env: {}, label: '/usr/bin/node' }]);
    expect(nodeCandidates(undefined, embedded).map((c) => c.label)).toEqual(['node', 'VS Code built-in Node']);
    expect(embedded.env).toEqual({ ELECTRON_RUN_AS_NODE: '1' });
  });

  it('reports a configured but invalid runtime instead of silently using another one', async () => {
    const result = await detectNode(new LocalProcessRunner(), path.join(dir || '.', 'no-such-node.exe'));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('configured-invalid');
  });
});

describe.skipIf(!runtime)('node harness', () => {
  it('finds top-level functions declared with function, const and let', async () => {
    const o = await run('function a(x) { return x * 2; }\nconst b = (x) => x + 1;\nlet c = function (x) { return -x; };\n', [
      { kind: 'call', function: 'a', args: [2], expected: 4 },
      { kind: 'call', function: 'b', args: [2], expected: 3 },
      { kind: 'call', function: 'c', args: [2], expected: -2 },
      { kind: 'call', function: 'missing', expected: 1 },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'passed', 'passed', 'failed']);
    expect(o.result?.tests[3]?.message).toMatch(/not found/);
  });

  it('compares strictly: true is not 1, objects by keys, Sets and Maps normalised', async () => {
    const o = await run('const f = (x) => x;\nconst s = () => new Set([3, 1, 2]);\nconst m = () => new Map([["a", 1]]);\n', [
      { kind: 'call', function: 'f', args: [1], expected: true },
      { kind: 'call', function: 'f', args: [{ a: 1, b: [1, 2] }], expected: { b: [1, 2], a: 1 } },
      { kind: 'call', function: 's', expected: [1, 2, 3] },
      { kind: 'call', function: 'm', expected: { a: 1 } },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['failed', 'passed', 'passed', 'passed']);
  });

  it('supports approx and unordered comparison', async () => {
    const o = await run('const f = () => 0.1 + 0.2;\nconst g = () => [3, 1, 2];\n', [
      { kind: 'call', function: 'f', expected: 0.3, compare: 'approx' },
      { kind: 'call', function: 'f', expected: 0.3 },
      { kind: 'call', function: 'g', expected: [1, 2, 3], compare: 'unordered' },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'failed', 'passed']);
  });

  it('points out a missing return', async () => {
    const o = await run('function f(x) { x * 2; }\n', [{ kind: 'call', function: 'f', args: [2], expected: 4 }]);
    expect(o.result?.tests[0]?.message).toMatch(/forget a `return`/);
  });

  it('awaits async functions and enforces their time limit', async () => {
    const o = await run(
      'async function slow() { await new Promise((r) => setTimeout(r, 20)); return 7; }\nfunction never() { return new Promise(() => {}); }\n',
      [
        { kind: 'call', function: 'slow', expected: 7 },
        { kind: 'call', function: 'never', expected: 1, timeoutMs: 300 },
      ],
    );
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'timeout']);
  });

  it('runs stdout tests including async output and normalises whitespace', async () => {
    const o = await run('console.log("boot");\nsetTimeout(() => console.log("online   "), 10);\nconsole.log([1, 2], { a: "x" });\n', [
      { kind: 'stdout', expected: "boot\n[ 1, 2 ] { a: 'x' }\nonline" },
    ]);
    expect(o.result?.tests[0]?.status).toBe('passed');
  });

  it('reads stdin through fs.readFileSync(0)', async () => {
    const o = await run('const name = require("node:fs").readFileSync(0, "utf8").trim();\nconsole.log(`hi ${name}`);\n', [{ kind: 'stdout', stdin: 'Ada\n', expected: 'hi Ada' }]);
    expect(o.result?.tests[0]?.status).toBe('passed');
  });

  it('reports syntax errors with line and column before running anything', async () => {
    const o = await run('function broken() {\n  return (1;\n}\n', [{ kind: 'call', function: 'broken', expected: 1 }]);
    expect(o.result?.status).toBe('syntax-error');
    expect(o.result?.syntax?.line).toBe(2);
    expect(o.result?.syntax?.column).toBeGreaterThan(0);
    expect(o.durationMs).toBe(0);
  });

  // Since 0.8.0 (ADR 0011) mission files may be ES modules: they run through the CommonJS conversion.
  it('runs a mission file that uses export, keeping its error lines', async () => {
    const o = await run('export function f() {\n  return 1;\n}\nexport const g = () => {\n  return null.x;\n};\n', [
      { kind: 'call', function: 'f', expected: 1 },
      { kind: 'call', function: 'g', expected: 1 },
    ]);
    expect(o.result?.status).toBe('ok');
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'error']);
    expect(o.result?.tests[1]?.error?.line).toBe(5);
  });

  it('still rejects module features the harness cannot provide', async () => {
    const o = await run('export const f = async () => 1;\nawait f();\n', [{ kind: 'call', function: 'f', expected: 1 }]);
    expect(o.result?.status).toBe('syntax-error');
    expect(o.result?.syntax?.message).toMatch(/Top-level `await`/);
  });

  it('filters stack traces to the learner file and reports the line', async () => {
    const o = await run('function f() {\n  const box = null;\n  return box.value;\n}\n', [{ kind: 'call', function: 'f', expected: 1 }]);
    const t = o.result!.tests[0]!;
    expect(t.status).toBe('error');
    expect(t.error?.type).toBe('TypeError');
    expect(t.error?.line).toBe(3);
    expect(t.error?.traceback).not.toContain('ascend_harness');
  });

  it('explains reassigning a const', async () => {
    const o = await run('function f() {\n  const n = 1;\n  n = 2;\n  return n;\n}\n', [{ kind: 'call', function: 'f', expected: 2 }]);
    expect(o.result?.tests[0]?.error?.message).toMatch(/cannot be reassigned/);
  });

  it('checks thrown errors including subclasses and async rejections', async () => {
    const o = await run(
      'class SignalError extends Error { constructor(m) { super(m); this.name = "SignalError"; } }\nfunction f(x) { if (x < 0) throw new RangeError("neg"); return x; }\nfunction g() { throw new SignalError("lost"); }\nasync function h() { throw new TypeError("async"); }\n',
      [
        { kind: 'raises', function: 'f', args: [-1], exception: 'RangeError' },
        { kind: 'raises', function: 'f', args: [-1], exception: 'Error' },
        { kind: 'raises', function: 'f', args: [1], exception: 'RangeError' },
        { kind: 'raises', function: 'g', exception: 'SignalError' },
        { kind: 'raises', function: 'h', exception: 'TypeError' },
      ],
    );
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'passed', 'failed', 'passed', 'passed']);
  });

  it('evaluates expressions after optional setup code', async () => {
    const o = await run('class Cart { constructor() { this.items = []; } add(x) { this.items.push(x); return this; } }\n', [
      { kind: 'expr', setup: 'const cart = new Cart();\ncart.add("chip").add("cable");', expr: 'cart.items', expected: ['chip', 'cable'] },
    ]);
    expect(o.result?.tests[0]?.status).toBe('passed');
  });

  it('stops endless loops per test and keeps running the other tests', async () => {
    const o = await run('function spin() { while (true) {} }\nfunction ok() { return 1; }\n', [
      { kind: 'call', function: 'spin', expected: 1, timeoutMs: 400 },
      { kind: 'call', function: 'ok', expected: 1 },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['timeout', 'passed']);
  });

  it('stops an endless loop at the top level of the file', async () => {
    const o = await run('while (true) {}\n', [{ kind: 'stdout', expected: '', timeoutMs: 400 }]);
    expect(o.result?.tests[0]?.status).toBe('timeout');
  });

  it('aborts runaway printing even when the learner catches the error', async () => {
    const o = await run('function f() { for (;;) { try { console.log("spam".repeat(100)); } catch (e) {} } }\n', [{ kind: 'call', function: 'f', expected: 1, timeoutMs: 1500 }]);
    expect(['error', 'timeout']).toContain(o.result?.tests[0]?.status);
    if (o.result?.tests[0]?.status === 'error') expect(o.result?.tests[0]?.message).toMatch(/Output limit/);
  });

  it('isolates state between tests', async () => {
    const o = await run('const items = [];\nfunction add(x) { items.push(x); return items.length; }\n', [
      { kind: 'call', function: 'add', args: [1], expected: 1 },
      { kind: 'call', function: 'add', args: [2], expected: 1 },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'passed']);
  });

  it('does not let learner timers keep the process alive', async () => {
    const o = await run('setInterval(() => {}, 1000);\nfunction f() { return 1; }\n', [{ kind: 'call', function: 'f', expected: 1 }]);
    expect(o.result?.tests[0]?.status).toBe('passed');
    expect(o.durationMs).toBeLessThan(8000);
  });

  it('flags correct but too slow solutions', async () => {
    const o = await run('function slow() { const end = Date.now() + 300; while (Date.now() < end) {} return 1; }\n', [{ kind: 'call', function: 'slow', expected: 1, maxMs: 50 }]);
    expect(o.result?.tests[0]?.status).toBe('failed');
    expect(o.result?.tests[0]?.message).toMatch(/too slow/);
  });

  it('runs programs in run mode with stdin and treats process.exit as a normal end', async () => {
    const file = await write('const s = require("fs").readFileSync(0, "utf8");\nconsole.log([...s.trim()].reverse().join(""));\nprocess.exit(0);\nconsole.log("never");\n', 'p.js');
    const o = await nodeExecutor(path.join(dir, 'runs')).runProgram(runtime!, file, 'dnocsa\n');
    expect(o.result?.run?.error ?? null).toBeNull();
    expect(o.result?.run?.stdout).toBe('ascond\n');
  });

  it('reports errors thrown in timer callbacks in run mode', async () => {
    const file = await write('setTimeout(() => { undefinedThing(); }, 5);\n', 'p.js');
    const o = await nodeExecutor(path.join(dir, 'runs')).runProgram(runtime!, file, undefined);
    expect(o.result?.run?.error?.type).toBe('ReferenceError');
    expect(o.result?.run?.error?.line).toBe(1);
  });

  it('does not leak secrets from the parent environment', async () => {
    process.env.ASCEND_TEST_SECRET = 'top-secret';
    const o = await run('function f() { return require("node:process").env.ASCEND_TEST_SECRET ?? null; }\n', [{ kind: 'call', function: 'f', expected: null }]);
    delete process.env.ASCEND_TEST_SECRET;
    expect(o.result?.tests[0]?.status).toBe('passed');
  });

  it('merges host-side quality rules into the result', async () => {
    const o = await run('var x = 1;\nfunction f(a) { if (a == 1) { return x; } try { return 2; } catch (e) {} }\n', [{ kind: 'call', function: 'f', args: [1], expected: 1 }], [
      { rule: 'no-var' },
      { rule: 'strict-equality' },
      { rule: 'no-empty-catch' },
      { rule: 'require-function', name: 'f' },
    ]);
    expect(o.result?.tests[0]?.status).toBe('passed');
    expect(o.result?.quality.map((q) => [q.rule, q.passed, q.line])).toEqual([
      ['no-var', false, 1],
      ['strict-equality', false, 2],
      ['no-empty-catch', false, 2],
      ['require-function', true, null],
    ]);
  });
});
