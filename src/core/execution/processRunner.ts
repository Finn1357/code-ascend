/**
 * Spawns processes with: no shell, minimal environment, timeout → kill tree, output cap, cancellation.
 * See SECURITY.md §2.1.
 */
import { spawn } from 'node:child_process';

export interface ExecRequest {
  command: string;
  args: string[];
  cwd: string;
  stdin?: string;
  timeoutMs: number;
  maxOutputBytes: number;
  env: Record<string, string>;
}

export interface ExecResult {
  exitCode: number | null;
  signal: string | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  truncated: boolean;
  cancelled: boolean;
  durationMs: number;
  spawnError?: string;
}

export interface ProcessRunner {
  run(request: ExecRequest, signal?: AbortSignal): Promise<ExecResult>;
}

const ENV_ALLOW = new Set([
  'PATH',
  'PATHEXT',
  'SYSTEMROOT',
  'WINDIR',
  'COMSPEC',
  'TEMP',
  'TMP',
  'TMPDIR',
  'HOME',
  'USERPROFILE',
  'LOCALAPPDATA',
  'APPDATA',
  'LANG',
  'LC_ALL',
  'LC_CTYPE',
  // Docker CLI needs these to find its context/daemon
  'DOCKER_HOST',
  'DOCKER_CONTEXT',
  'DOCKER_CONFIG',
  'PROGRAMDATA',
  'PROGRAMFILES',
]);

/** Copies only allow-listed variables. Secrets in the parent environment are not passed through. */
export function minimalEnv(base: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(base)) {
    if (value !== undefined && ENV_ALLOW.has(key.toUpperCase())) env[key] = value;
  }
  return env;
}

function killTree(pid: number | undefined): void {
  if (!pid) return;
  if (process.platform === 'win32') {
    try {
      const killer = spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      killer.on('error', () => undefined);
    } catch {
      /* ignore */
    }
    return;
  }
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      /* already gone */
    }
  }
}

export class LocalProcessRunner implements ProcessRunner {
  run(request: ExecRequest, signal?: AbortSignal): Promise<ExecResult> {
    const started = Date.now();
    return new Promise((resolve) => {
      const stdout: Buffer[] = [];
      const stderr: Buffer[] = [];
      let bytes = 0;
      let timedOut = false;
      let truncated = false;
      let cancelled = false;
      let settled = false;

      const finish = (exitCode: number | null, sig: string | null, spawnError?: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        resolve({
          exitCode,
          signal: sig,
          stdout: Buffer.concat(stdout).toString('utf8'),
          stderr: Buffer.concat(stderr).toString('utf8'),
          timedOut,
          truncated,
          cancelled,
          durationMs: Date.now() - started,
          ...(spawnError ? { spawnError } : {}),
        });
      };

      let child: ReturnType<typeof spawn>;
      try {
        child = spawn(request.command, request.args, {
          cwd: request.cwd,
          env: request.env,
          shell: false,
          windowsHide: true,
          detached: process.platform !== 'win32',
          stdio: ['pipe', 'pipe', 'pipe'],
        });
      } catch (err) {
        finish(null, null, (err as Error).message);
        return;
      }

      const onAbort = () => {
        cancelled = true;
        killTree(child.pid);
      };
      if (signal?.aborted) onAbort();
      signal?.addEventListener('abort', onAbort);

      const timer = setTimeout(() => {
        timedOut = true;
        killTree(child.pid);
      }, request.timeoutMs);

      const collect = (target: Buffer[]) => (chunk: Buffer) => {
        if (truncated) return;
        bytes += chunk.length;
        if (bytes > request.maxOutputBytes) {
          truncated = true;
          const keep = chunk.length - (bytes - request.maxOutputBytes);
          if (keep > 0) target.push(chunk.subarray(0, keep));
          killTree(child.pid);
          return;
        }
        target.push(chunk);
      };
      child.stdout?.on('data', collect(stdout));
      child.stderr?.on('data', collect(stderr));
      child.on('error', (err) => finish(null, null, err.message));
      child.on('close', (code, sig) => finish(code, sig));

      child.stdin?.on('error', () => undefined);
      if (request.stdin) child.stdin?.write(request.stdin);
      child.stdin?.end();
    });
  }
}
