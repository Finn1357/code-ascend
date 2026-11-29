/** Windows-robust file replacement used by the save store (EPERM from scanners / sync clients). */
import { describe, expect, it } from 'vitest';
import { replaceFile, type FileOps } from '../../src/core/storage/replaceFile';

function fakeOps(failures: number, code = 'EPERM') {
  const calls: string[] = [];
  let left = failures;
  const ops: FileOps = {
    rename: async () => {
      calls.push('rename');
      if (left-- > 0) throw Object.assign(new Error(code), { code });
    },
    copyFile: async () => {
      calls.push('copy');
    },
    unlink: async () => {
      calls.push('unlink');
    },
    sleep: async () => undefined,
  };
  return { ops, calls };
}

describe('replaceFile', () => {
  it('renames on the first try when nothing holds the file', async () => {
    const { ops, calls } = fakeOps(0);
    expect(await replaceFile('a.tmp', 'a', ops)).toBe('renamed');
    expect(calls).toEqual(['rename']);
  });

  it('retries a briefly locked file', async () => {
    const { ops, calls } = fakeOps(2, 'EBUSY');
    expect(await replaceFile('a.tmp', 'a', ops)).toBe('renamed');
    expect(calls).toEqual(['rename', 'rename', 'rename']);
  });

  it('falls back to copying instead of losing the write', async () => {
    const { ops, calls } = fakeOps(99);
    expect(await replaceFile('a.tmp', 'a', ops, 3)).toBe('copied');
    expect(calls).toEqual(['rename', 'rename', 'rename', 'copy', 'unlink']);
  });

  it('does not hide real errors', async () => {
    const { ops } = fakeOps(1, 'ENOSPC');
    await expect(replaceFile('a.tmp', 'a', ops)).rejects.toThrow('ENOSPC');
  });
});
