/**
 * Where mission files live (milestone 2.6). Pure path logic, unit-tested.
 *
 * Without a setting, missions stay in VS Code's private extension storage. With
 * `codeAscend.missions.folder`, CODE//ASCEND uses its own subfolder inside the chosen folder and
 * only ever writes and deletes inside that subfolder — never the chosen folder itself.
 */
import path from 'node:path';

export const MISSIONS_SUBFOLDER = 'code-ascend-missions';

export function resolveMissionRoot(storageDir: string, configured: string | undefined): { root: string; custom: boolean } {
  const value = (configured ?? '').trim();
  if (value && path.isAbsolute(value)) return { root: path.join(path.resolve(value), MISSIONS_SUBFOLDER), custom: true };
  return { root: path.join(storageDir, 'workspaces'), custom: false };
}
