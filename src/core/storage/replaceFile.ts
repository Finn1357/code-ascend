/**
 * Moves a freshly written temp file over its target. On Windows a virus scanner or a sync client
 * (OneDrive, Dropbox …) can hold a new file for a moment, and the rename fails with EPERM / EBUSY /
 * EACCES. We retry briefly; if it still fails, the content is copied over the target instead
 * (not atomic, but the save backup still exists) — losing a save would be worse.
 */
import { promises as fsp } from 'node:fs';

export interface FileOps {
  rename(from: string, to: string): Promise<void>;
  copyFile(from: string, to: string): Promise<void>;
  unlink(file: string): Promise<void>;
  sleep(ms: number): Promise<void>;
}

const RETRYABLE = new Set(['EPERM', 'EBUSY', 'EACCES']);

const nodeOps: FileOps = {
  rename: (a, b) => fsp.rename(a, b),
  copyFile: (a, b) => fsp.copyFile(a, b),
  unlink: (a) => fsp.unlink(a),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export async function replaceFile(tmp: string, target: string, ops: FileOps = nodeOps, attempts = 8): Promise<'renamed' | 'copied'> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      await ops.rename(tmp, target);
      return 'renamed';
    } catch (err) {
      if (!RETRYABLE.has((err as NodeJS.ErrnoException).code ?? '')) throw err;
      await ops.sleep(20 * (attempt + 1));
    }
  }
  await ops.copyFile(tmp, target);
  await ops.unlink(tmp).catch(() => undefined);
  return 'copied';
}
