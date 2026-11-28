import os from 'node:os';
import { describe, expect, it } from 'vitest';
import { LocalProcessRunner, minimalEnv } from '../../../src/core/execution/processRunner';
import { buildDockerArgs } from '../../../src/core/execution/pythonExecutor';
import { candidateCommands } from '../../../src/core/execution/pythonRuntime';

const runner = new LocalProcessRunner();
const node = process.execPath;
const base = { cwd: os.tmpdir(), maxOutputBytes: 1_000_000, env: minimalEnv() };

describe('LocalProcessRunner', () => {
  it('runs a process without a shell and captures output', async () => {
    const r = await runner.run({ ...base, command: node, args: ['-e', 'process.stdout.write("ok"); process.stderr.write("err")'], timeoutMs: 10000 });
    expect(r).toMatchObject({ exitCode: 0, stdout: 'ok', stderr: 'err', timedOut: false, truncated: false });
  });

  it('passes stdin', async () => {
    const r = await runner.run({ ...base, command: node, args: ['-e', 'process.stdin.on("data", d => process.stdout.write(String(d).toUpperCase()))'], stdin: 'grid', timeoutMs: 10000 });
    expect(r.stdout).toBe('GRID');
  });

  it('kills processes that exceed the timeout', async () => {
    const r = await runner.run({ ...base, command: node, args: ['-e', 'setInterval(() => {}, 1000)'], timeoutMs: 400 });
    expect(r.timedOut).toBe(true);
    expect(r.durationMs).toBeLessThan(8000);
  });

  it('stops runaway output at the cap', async () => {
    const r = await runner.run({ ...base, command: node, args: ['-e', 'for(;;) process.stdout.write("x".repeat(1024))'], timeoutMs: 10000, maxOutputBytes: 64 * 1024 });
    expect(r.truncated).toBe(true);
    expect(r.stdout.length).toBeLessThanOrEqual(64 * 1024);
  });

  it('supports cancellation', async () => {
    const abort = new AbortController();
    const promise = runner.run({ ...base, command: node, args: ['-e', 'setInterval(() => {}, 1000)'], timeoutMs: 20000 }, abort.signal);
    setTimeout(() => abort.abort(), 200);
    expect((await promise).cancelled).toBe(true);
  });

  it('reports a missing executable instead of throwing', async () => {
    const r = await runner.run({ ...base, command: 'definitely-not-a-real-binary-ascend', args: [], timeoutMs: 5000 });
    expect(r.spawnError).toBeDefined();
  });
});

describe('minimal environment', () => {
  it('drops secrets and keeps only allow-listed variables', () => {
    const env = minimalEnv({ PATH: '/bin', HOME: '/home/a', AWS_SECRET_ACCESS_KEY: 'x', GITHUB_TOKEN: 'y', ANTHROPIC_API_KEY: 'z', PYTHONPATH: '/evil' });
    expect(env).toEqual({ PATH: '/bin', HOME: '/home/a' });
  });
});

describe('runtime detection order', () => {
  it('prefers the configured interpreter exclusively', () => {
    expect(candidateCommands('win32', 'C:/Python/python.exe')).toEqual([{ command: 'C:/Python/python.exe', prefix: [] }]);
  });
  it('uses the py launcher first on Windows and python3 first elsewhere', () => {
    expect(candidateCommands('win32')[0]).toEqual({ command: 'py', prefix: ['-3'] });
    expect(candidateCommands('linux')[0]).toEqual({ command: 'python3', prefix: [] });
  });
});

describe('docker sandbox arguments', () => {
  const args = buildDockerArgs({ name: 'ascend-x', image: 'python:3.12-alpine', workDir: '/w', harnessDir: '/h', outDir: '/o', harnessFile: 'ascend_harness.py' });
  it.each([
    ['--network', 'none'],
    ['--memory', '256m'],
    ['--pids-limit', '64'],
    ['--cap-drop', 'ALL'],
    ['--security-opt', 'no-new-privileges'],
    ['--user', '65534:65534'],
  ])('sets %s %s', (flag, value) => {
    expect(args[args.indexOf(flag) + 1]).toBe(value);
  });
  it('mounts learner code and harness read-only and runs isolated Python', () => {
    expect(args).toContain('--read-only');
    expect(args).toContain('/w:/work:ro');
    expect(args).toContain('/h:/harness:ro');
    expect(args).toContain('-I');
  });
});
