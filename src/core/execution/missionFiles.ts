/**
 * Prepared copies of a mission for execution (milestone 2.6 part 2, ADR 0011).
 *
 * JavaScript files with ES module syntax and every TypeScript file are transformed before the harness
 * runs them (CommonJS conversion / type erasure). The transformed files are written to a private temp
 * folder next to each other, so the harness's mission-folder `require('./x')` finds them; the learner's
 * own files are never modified. Line numbers are preserved by both transformations.
 */
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { toCommonJs } from '../analysis/modules';
import type { ExecutionOutcome, HarnessSyntax } from './harnessTypes';

export interface PreparedFile {
  name: string;
  code: string;
}

/** Writes `files` into a fresh temp folder, runs `fn` with the path of `mainName`, then removes the folder. */
export async function withPreparedMission<T>(tempRoot: string, files: PreparedFile[], mainName: string, fn: (mainPath: string) => Promise<T>): Promise<T> {
  await fsp.mkdir(tempRoot, { recursive: true });
  const dir = await fsp.mkdtemp(path.join(tempRoot, 'mission-'));
  try {
    for (const f of files) await fsp.writeFile(path.join(dir, path.basename(f.name)), f.code, 'utf8');
    return await fn(path.join(dir, mainName));
  } finally {
    await fsp.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Mission files of one kind next to the main file (non-recursive), main file first. */
export async function siblingFiles(mainPath: string, extension: string, exclude: (name: string) => boolean = () => false): Promise<PreparedFile[]> {
  const dir = path.dirname(mainPath);
  const main = path.basename(mainPath);
  const names = (await fsp.readdir(dir)).filter((n) => n.endsWith(extension) && !n.endsWith('.d.ts') && n !== main && !exclude(n)).sort();
  const out: PreparedFile[] = [{ name: main, code: await fsp.readFile(mainPath, 'utf8') }];
  for (const n of names) out.push({ name: n, code: await fsp.readFile(path.join(dir, n), 'utf8') });
  return out;
}

/**
 * A syntax problem in a sibling file: the message names the file, and `line` stays empty because
 * editor diagnostics are attached to the main file only.
 */
export function siblingSyntax(syntax: HarnessSyntax, file: string, mainName: string): HarnessSyntax {
  if (file === mainName) return syntax;
  return { ...syntax, message: `${file}${syntax.line ? ` line ${syntax.line}` : ''}: ${syntax.message}`, line: null, column: null };
}

export type ConvertedMission = { ok: true; files: PreparedFile[]; anyModule: boolean } | { ok: false; syntax: HarnessSyntax };

/** Converts every file's module syntax to CommonJS; `rename` maps the source name to the run name (.ts → .js). */
export function convertModules(
  files: PreparedFile[],
  mainName: string,
  rename: (name: string) => string = (n) => n,
  mapSpecifier?: (specifier: string) => string,
): ConvertedMission {
  const out: PreparedFile[] = [];
  let anyModule = false;
  for (const f of files) {
    const converted = toCommonJs(f.code, mapSpecifier ? { mapSpecifier } : {});
    if (!converted.ok) return { ok: false, syntax: siblingSyntax(converted.syntax, f.name, mainName) };
    anyModule ||= converted.isModule;
    out.push({ name: rename(f.name), code: converted.code });
  }
  return { ok: true, files: out, anyModule };
}

export function failureOutcome(failure: string): ExecutionOutcome {
  return { result: null, timedOut: false, cancelled: false, truncated: false, durationMs: 0, failure };
}
