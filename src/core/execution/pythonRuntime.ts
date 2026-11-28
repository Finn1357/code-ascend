/**
 * Python runtime detection. Once found, the absolute `sys.executable` is used for all runs
 * (no repeated PATH lookups).
 */
import os from 'node:os';
import { minimalEnv, type ProcessRunner } from './processRunner';
import type { DetectResult, RuntimeInfo } from './runtimeInfo';

export type PythonRuntime = RuntimeInfo;
export type { DetectResult } from './runtimeInfo';

export const MIN_PYTHON: [number, number] = [3, 9];

const PROBE = 'import sys, json; print(json.dumps({"v": list(sys.version_info[:3]), "exe": sys.executable}))';

export function candidateCommands(platform: NodeJS.Platform, configured?: string): { command: string; prefix: string[] }[] {
  if (configured && configured.trim()) return [{ command: configured.trim(), prefix: [] }];
  if (platform === 'win32') {
    return [
      { command: 'py', prefix: ['-3'] },
      { command: 'python', prefix: [] },
      { command: 'python3', prefix: [] },
    ];
  }
  return [
    { command: 'python3', prefix: [] },
    { command: 'python', prefix: [] },
  ];
}

export async function detectPython(runner: ProcessRunner, configured?: string, platform = process.platform): Promise<DetectResult> {
  let tooOld: string | undefined;
  for (const candidate of candidateCommands(platform, configured)) {
    const result = await runner.run({
      command: candidate.command,
      args: [...candidate.prefix, '-I', '-c', PROBE],
      cwd: os.tmpdir(),
      timeoutMs: 6000,
      maxOutputBytes: 16_384,
      env: minimalEnv(),
    });
    if (result.spawnError || result.exitCode !== 0) continue;
    try {
      const line = result.stdout.trim().split(/\r?\n/).pop() ?? '';
      const info = JSON.parse(line) as { v: number[]; exe: string };
      const [major = 0, minor = 0] = info.v;
      const version = info.v.join('.');
      if (major < MIN_PYTHON[0] || (major === MIN_PYTHON[0] && minor < MIN_PYTHON[1])) {
        tooOld = version;
        continue;
      }
      return {
        ok: true,
        runtime: { language: 'python', executable: info.exe || candidate.command, version, source: [candidate.command, ...candidate.prefix].join(' ') },
      };
    } catch {
      continue;
    }
  }
  if (configured && configured.trim()) {
    return {
      ok: false,
      reason: 'configured-invalid',
      message: `The configured interpreter "${configured}" could not be started or is older than Python ${MIN_PYTHON.join('.')}.`,
    };
  }
  if (tooOld) {
    return { ok: false, reason: 'too-old', message: `Found Python ${tooOld}, but CODE//ASCEND needs Python ${MIN_PYTHON.join('.')} or newer.` };
  }
  return { ok: false, reason: 'not-found', message: 'No Python 3 interpreter was found on this machine.' };
}
