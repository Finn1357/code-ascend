/** Shared helpers for tests that need a real Python interpreter. */
import os from 'node:os';
import path from 'node:path';
import { promises as fsp } from 'node:fs';
import { LocalProcessRunner } from '../../src/core/execution/processRunner';
import { PythonExecutor } from '../../src/core/execution/pythonExecutor';
import { detectPython, type PythonRuntime } from '../../src/core/execution/pythonRuntime';

export const ROOT = path.resolve(__dirname, '..', '..');
export const HARNESS = path.join(ROOT, 'runtime', 'python', 'ascend_harness.py');
export const PACKS = path.join(ROOT, 'content', 'packs');
/** Folder the content execution tests and `content:fill` work on: the shipped packs, or the drafts (`npm run drafts:*`). */
export const CONTENT_ROOT = process.env.ASCEND_CONTENT_ROOT ? path.resolve(ROOT, process.env.ASCEND_CONTENT_ROOT) : PACKS;

let cached: Promise<PythonRuntime | null> | undefined;

export function findPython(): Promise<PythonRuntime | null> {
  cached ??= (async () => {
    const result = await detectPython(new LocalProcessRunner(), process.env.ASCEND_PYTHON);
    if (!result.ok) {
      console.warn(`[tests] Python not available — Python-dependent tests are skipped. ${result.message}`);
      return null;
    }
    return result.runtime;
  })();
  return cached;
}

export async function tempDir(prefix: string): Promise<string> {
  return fsp.mkdtemp(path.join(os.tmpdir(), `ascend-${prefix}-`));
}

export function executor(tempRoot: string, timeoutMs = 15000): PythonExecutor {
  return new PythonExecutor({
    runner: new LocalProcessRunner(),
    harnessPath: HARNESS,
    tempRoot,
    timeoutMs,
    sandbox: 'process',
    dockerImage: 'python:3.12-alpine',
  });
}
