/**
 * Node.js runtime detection for JavaScript missions.
 * Order: configured path → `node` on PATH → the Node runtime built into VS Code itself
 * (the Electron binary started with ELECTRON_RUN_AS_NODE=1), so JavaScript works without installing anything.
 */
import os from 'node:os';
import { minimalEnv, type ProcessRunner } from './processRunner';
import type { DetectResult, RuntimeInfo } from './runtimeInfo';

export const MIN_NODE: [number, number] = [18, 0];

const PROBE = 'console.log(JSON.stringify({ v: process.versions.node, exe: process.execPath }))';

export interface NodeCandidate {
  command: string;
  env: Record<string, string>;
  label: string;
}

/** The runtime embedded in the editor (pass `process.execPath` of the extension host). */
export function embeddedNodeCandidate(execPath: string): NodeCandidate {
  return { command: execPath, env: { ELECTRON_RUN_AS_NODE: '1' }, label: 'VS Code built-in Node' };
}

export function nodeCandidates(configured?: string, embedded?: NodeCandidate): NodeCandidate[] {
  if (configured && configured.trim()) return [{ command: configured.trim(), env: {}, label: configured.trim() }];
  return [{ command: 'node', env: {}, label: 'node' }, ...(embedded ? [embedded] : [])];
}

function tooOldVersion(version: string): boolean {
  const [major = 0, minor = 0] = version.split('.').map((p) => Number.parseInt(p, 10));
  return major < MIN_NODE[0] || (major === MIN_NODE[0] && minor < MIN_NODE[1]);
}

export async function detectNode(runner: ProcessRunner, configured?: string, embedded?: NodeCandidate): Promise<DetectResult> {
  let tooOld: string | undefined;
  for (const candidate of nodeCandidates(configured, embedded)) {
    const result = await runner.run({
      command: candidate.command,
      args: ['-e', PROBE],
      cwd: os.tmpdir(),
      timeoutMs: 8000,
      maxOutputBytes: 16_384,
      env: { ...minimalEnv(), ...candidate.env },
    });
    if (result.spawnError || result.exitCode !== 0) continue;
    try {
      const line = result.stdout.trim().split(/\r?\n/).pop() ?? '';
      const info = JSON.parse(line) as { v: string; exe: string };
      if (tooOldVersion(info.v)) {
        tooOld = info.v;
        continue;
      }
      const embeddedRun = Object.keys(candidate.env).length > 0;
      const runtime: RuntimeInfo = {
        language: 'javascript',
        executable: embeddedRun ? candidate.command : info.exe || candidate.command,
        version: info.v,
        source: candidate.label,
        ...(embeddedRun ? { env: candidate.env } : {}),
      };
      return { ok: true, runtime };
    } catch {
      continue;
    }
  }
  if (configured && configured.trim()) {
    return {
      ok: false,
      reason: 'configured-invalid',
      message: `The configured Node.js "${configured}" could not be started or is older than Node ${MIN_NODE[0]}.`,
    };
  }
  if (tooOld) return { ok: false, reason: 'too-old', message: `Found Node.js ${tooOld}, but CODE//ASCEND needs Node ${MIN_NODE[0]} or newer.` };
  return { ok: false, reason: 'not-found', message: 'No Node.js runtime was found on this machine.' };
}
