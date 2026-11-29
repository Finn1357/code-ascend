/** Multi-file missions (milestone 2.6) in both harnesses, exercised for real. */
import path from 'node:path';
import { promises as fsp } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { TestCase } from '../../../src/core/content/schema';
import type { CodeExecutor } from '../../../src/core/execution/harnessExecutor';
import type { RuntimeInfo } from '../../../src/core/execution/runtimeInfo';
import { findNode, nodeExecutor } from '../../helpers/node';
import { executor as pythonExecutor, findPython, tempDir } from '../../helpers/python';

const python = await findPython();
const node = await findNode();
let dir = '';
let n = 0;

beforeAll(async () => {
  dir = await tempDir('multifile');
});
afterAll(async () => {
  await fsp.rm(dir, { recursive: true, force: true });
});

async function run(exec: CodeExecutor, runtime: RuntimeInfo, files: Record<string, string>, main: string, tests: Partial<TestCase>[]) {
  const sub = path.join(dir, `case-${++n}`, 'mission');
  await fsp.mkdir(sub, { recursive: true });
  for (const [name, code] of Object.entries(files)) await fsp.writeFile(path.join(sub, name), code, 'utf8');
  const full = tests.map((t, i) => ({ id: `t${i}`, name: `t${i}`, hidden: false, args: [], kwargs: {}, compare: 'exact', ...t }) as TestCase);
  const outcome = await exec.runTests(runtime, { solutionPath: path.join(sub, main), tests: full, quality: [], bonus: [] });
  return outcome.result?.tests ?? [];
}

describe.skipIf(!python)('python multi-file missions', () => {
  const py = () => pythonExecutor(path.join(dir, 'runs'));

  it('imports sibling modules fresh for every test and names them in tracebacks', async () => {
    const tests = await run(
      py(),
      python!,
      {
        'station.py': 'from counter import tick, boom\n\ndef twice():\n    tick()\n    return tick()\n',
        'counter.py': 'calls = []\n\ndef tick():\n    calls.append(1)\n    return len(calls)\n\ndef boom():\n    return 1 / 0\n',
      },
      'station.py',
      [
        { kind: 'call', function: 'twice', expected: 2 },
        { kind: 'call', function: 'twice', expected: 2 }, // would be 4 if counter.py kept its state
        { kind: 'call', function: 'boom', expected: 1 },
      ],
    );
    expect(tests.map((t) => t.status)).toEqual(['passed', 'passed', 'error']);
    expect(tests[2]?.error?.traceback).toMatch(/counter\.py, line 8, in boom/);
    expect(tests[2]?.error?.line ?? null).toBeNull(); // the main file is not involved, so no editor line there
  });
});

describe.skipIf(!node)('node multi-file missions', () => {
  const js = () => nodeExecutor(path.join(dir, 'runs'));

  it('loads siblings with require inside the sandbox, fresh per test, with captured output', async () => {
    const tests = await run(
      js(),
      node!,
      {
        'station.js': "const { tick, boom } = require('./counter');\nfunction twice() {\n  tick();\n  return tick();\n}\n",
        'counter.js': "const calls = [];\nfunction tick() {\n  calls.push(1);\n  console.log('tick', calls.length);\n  return calls.length;\n}\nfunction boom() {\n  return null.value;\n}\nmodule.exports = { tick, boom };\n",
      },
      'station.js',
      [
        { kind: 'call', function: 'twice', expected: 2 },
        { kind: 'call', function: 'twice', expected: 2 },
        { kind: 'call', function: 'boom', expected: 1 },
      ],
    );
    expect(tests.map((t) => t.status)).toEqual(['passed', 'passed', 'error']);
    expect(tests[0]?.stdout).toBe('tick 1\ntick 2\n');
    expect(tests[2]?.error?.traceback).toMatch(/counter\.js, line 8, in boom/);
  });

  it('refuses a symbolic link that leads out of the mission folder', async (ctx) => {
    const outside = await tempDir('outside');
    await fsp.writeFile(path.join(outside, 'secret.js'), 'module.exports = { token: 42 };\n', 'utf8');
    const sub = path.join(await tempDir('linked'), 'mission');
    await fsp.mkdir(sub, { recursive: true });
    try {
      await fsp.symlink(path.join(outside, 'secret.js'), path.join(sub, 'secret.js'), 'file');
    } catch {
      ctx.skip(); // creating symlinks needs extra rights on Windows (developer mode); the check itself is platform-neutral
      return;
    }
    await fsp.writeFile(path.join(sub, 'station.js'), "function load() {\n  return require('./secret').token;\n}\n", 'utf8');
    const outcome = await js().runTests(node!, { solutionPath: path.join(sub, 'station.js'), tests: [{ id: 't', name: 't', hidden: false, kind: 'call', function: 'load', args: [], kwargs: {}, expected: 42, compare: 'exact' }], quality: [], bonus: [] });
    expect(outcome.result?.tests[0]?.status).toBe('error');
    expect(outcome.result?.tests[0]?.message).toMatch(/only files in the mission folder/);
  });

  it('refuses to load files outside the mission folder', async () => {
    const tests = await run(js(), node!, { 'station.js': "function load() {\n  return require('../secret');\n}\n" }, 'station.js', [{ kind: 'call', function: 'load', expected: null }]);
    expect(tests[0]?.status).toBe('error');
    expect(tests[0]?.message).toMatch(/only files in the mission folder/);
  });
});
