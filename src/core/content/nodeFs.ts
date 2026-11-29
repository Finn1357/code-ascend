/**
 * Node file-system adapter for the pack loader (host + tests only).
 */
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { loadPack, type ContentIssue, type FsLike } from './packLoader';
import { ContentRegistry } from './registry';
import type { ResolvedPack, Trust } from './schema';

export function nodeFs(root: string): FsLike {
  const resolve = (relative: string) => {
    const full = path.resolve(root, ...relative.split('/'));
    const rel = path.relative(root, full);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`path escapes pack root: ${relative}`);
    return full;
  };
  return {
    // async, so a path outside the pack is a rejected promise like every other read error
    readText: async (relative) => fsp.readFile(resolve(relative), 'utf8'),
    exists: async (relative) => {
      try {
        await fsp.access(resolve(relative));
        return true;
      } catch {
        return false;
      }
    },
  };
}

/** Loads every pack directory below `packsRoot`. */
export async function loadPacksFromDirectory(packsRoot: string, trust: Trust): Promise<ContentRegistry> {
  const packs: ResolvedPack[] = [];
  const issues: ContentIssue[] = [];
  let entries: string[] = [];
  try {
    entries = (await fsp.readdir(packsRoot, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  } catch (err) {
    issues.push({ packId: '*', path: packsRoot, message: `cannot list packs: ${(err as Error).message}` });
  }
  for (const dir of entries) {
    const result = await loadPack(nodeFs(path.join(packsRoot, dir)), trust, dir);
    issues.push(...result.issues);
    if (result.pack) packs.push(result.pack);
  }
  return new ContentRegistry(packs, issues);
}
