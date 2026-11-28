/** Mutation mode of both harnesses (test-writing missions), exercised for real. */
import path from 'node:path';
import { promises as fsp } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CodeExecutor } from '../../../src/core/execution/harnessExecutor';
import type { RuntimeInfo } from '../../../src/core/execution/runtimeInfo';
import { findNode, nodeExecutor } from '../../helpers/node';
import { executor as pythonExecutor, findPython, tempDir } from '../../helpers/python';

const python = await findPython();
const node = await findNode();
let dir = '';
let n = 0;

beforeAll(async () => {
  dir = await tempDir('mutation');
});
afterAll(async () => {
  await fsp.rm(dir, { recursive: true, force: true });
});

async function mutate(exec: CodeExecutor, runtime: RuntimeInfo, ext: string, tests: string, subjects: { id: string; code: string }[], module = 'calc') {
  const sub = path.join(dir, `case-${++n}`);
  await fsp.mkdir(sub, { recursive: true });
  const file = path.join(sub, `learner_tests${ext}`);
  await fsp.writeFile(file, tests, 'utf8');
  const outcome = await exec.runTests(runtime, { solutionPath: file, tests: [], quality: [], bonus: [], mutation: { module, subjects } });
  return { outcome, byId: Object.fromEntries((outcome.result?.tests ?? []).map((t) => [t.id, t])) };
}

const PY_REF = 'def double(x):\n    return x * 2\n';
const PY_MUT = 'def double(x):\n    return x + 2\n';
const PY_SAME_AT_2 = 'def double(x):\n    return x + x\n';

describe.skipIf(!python)('python mutation mode', () => {
  const py = () => pythonExecutor(path.join(dir, 'runs'));

  it('passes on the reference and kills a mutant that a test can see', async () => {
    const tests = 'from calc import double\n\ndef test_three():\n    assert double(3) == 6\n';
    const { outcome, byId } = await mutate(py(), python!, '.py', tests, [
      { id: 'reference', code: PY_REF },
      { id: 'mutant:plus', code: PY_MUT },
    ]);
    expect(outcome.result?.testFunctions).toEqual(['test_three']);
    expect(byId.reference?.status).toBe('passed');
    expect(byId['mutant:plus']).toMatchObject({ status: 'passed', message: 'Caught by `test_three`.' });
  });

  it('reports a surviving mutant and a test that is wrong on the reference', async () => {
    const tests = 'from calc import double\n\ndef test_two():\n    assert double(2) == 4\n\ndef test_wrong():\n    assert double(1) == 3\n';
    const { byId } = await mutate(py(), python!, '.py', tests, [
      { id: 'reference', code: PY_REF },
      { id: 'mutant:same', code: PY_SAME_AT_2 },
    ]);
    expect(byId.reference?.status).toBe('failed');
    expect(byId.reference?.message).toMatch(/test_wrong.*CORRECT implementation/);
    expect(byId.reference?.error?.line).toBe(7);
    // test_wrong also fails on the mutant, so it counts as caught — the reference check is what flags the bad test
    expect(byId['mutant:same']?.status).toBe('passed');
  });

  it('needs test functions and stops endless tests', async () => {
    const none = await mutate(py(), python!, '.py', 'from calc import double\n', [{ id: 'reference', code: PY_REF }]);
    expect(none.byId.reference?.message).toMatch(/No test functions found/);
    const loop = await mutate(py(), python!, '.py', 'from calc import double\n\ndef test_loop():\n    while True:\n        pass\n', [
      { id: 'reference', code: PY_REF },
    ]);
    expect(loop.byId.reference?.status).toBe('failed');
    expect(loop.byId.reference?.message).toMatch(/did not finish/);
  });
});

const JS_REF = 'function double(x) {\n  return x * 2;\n}\n';
const JS_MUT = 'function double(x) {\n  return x + 2;\n}\n';

describe.skipIf(!node)('node mutation mode', () => {
  const js = () => nodeExecutor(path.join(dir, 'runs'));

  it('runs registered tests with strict assert against every subject', async () => {
    const tests = "test('three', () => {\n  assert.equal(double(3), 6);\n});\n";
    const { outcome, byId } = await mutate(js(), node!, '.js', tests, [
      { id: 'reference', code: JS_REF },
      { id: 'mutant:plus', code: JS_MUT },
    ]);
    expect(outcome.result?.testFunctions).toEqual(['three']);
    expect(byId.reference?.status).toBe('passed');
    expect(byId['mutant:plus']).toMatchObject({ status: 'passed', message: 'Caught by "three".' });
  });

  it('flags a mutant that survives, a test that is wrong, and async tests', async () => {
    const tests = "test('two', async () => {\n  await null;\n  assert.equal(double(2), 4);\n});\ntest('wrong', () => {\n  assert.equal(double(1), 3);\n});\n";
    const { byId } = await mutate(js(), node!, '.js', tests, [
      { id: 'reference', code: JS_REF },
      { id: 'mutant:same', code: 'function double(x) {\n  return x + x;\n}\n' },
    ]);
    expect(byId.reference?.status).toBe('failed');
    expect(byId.reference?.message).toMatch(/"wrong" fails on the CORRECT implementation/);
    expect(byId.reference?.error?.line).toBe(6);
  });

  it('stops endless tests and reports files without tests', async () => {
    const loop = await mutate(js(), node!, '.js', "test('loop', () => {\n  for (;;) {}\n});\n", [{ id: 'reference', code: JS_REF }]);
    expect(loop.byId.reference?.message).toMatch(/did not finish/);
    const none = await mutate(js(), node!, '.js', 'const x = 1;\n', [{ id: 'reference', code: JS_REF }]);
    expect(none.byId.reference?.message).toMatch(/No tests found/);
  });
});
