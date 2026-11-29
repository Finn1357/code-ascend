/** Configurable mission folder (milestone 2.6): CODE//ASCEND only ever owns its own subfolder. */
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MISSIONS_SUBFOLDER, resolveMissionRoot } from '../../src/core/util/missionRoot';

const storage = path.resolve('/storage/code-ascend');

describe('resolveMissionRoot', () => {
  it('keeps missions in the extension storage by default', () => {
    expect(resolveMissionRoot(storage, '')).toEqual({ root: path.join(storage, 'workspaces'), custom: false });
    expect(resolveMissionRoot(storage, undefined).custom).toBe(false);
    expect(resolveMissionRoot(storage, '   ').custom).toBe(false);
  });

  it('uses its own subfolder inside a chosen folder, never the folder itself', () => {
    const chosen = path.resolve('/home/ada/projects');
    const r = resolveMissionRoot(storage, chosen);
    expect(r).toEqual({ root: path.join(chosen, MISSIONS_SUBFOLDER), custom: true });
    expect(r.root).not.toBe(chosen);
    expect(path.dirname(r.root)).toBe(chosen);
  });

  it('ignores relative paths (a relative folder would depend on the current directory)', () => {
    expect(resolveMissionRoot(storage, 'projects/missions').custom).toBe(false);
  });
});
