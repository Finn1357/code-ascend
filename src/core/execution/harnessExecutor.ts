/**
 * Shared execution pipeline for all languages: write a declarative spec, start the trusted harness
 * as a restricted local process or in Docker, collect the (incrementally written) JSON result.
 * Language executors only decide *which* command starts their harness.
 */
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { LanguageId } from '../content/languages';
import type { BonusObjective, CodeChallenge, QualityRule, TestCase } from '../content/schema';
import type { ExecutionOutcome, HarnessResult } from './harnessTypes';
import { minimalEnv, type ExecResult, type ProcessRunner } from './processRunner';
import type { RuntimeInfo } from './runtimeInfo';

export type SandboxMode = 'process' | 'docker';

export interface ExecutorOptions {
  runner: ProcessRunner;
  harnessPath: string;
  /** directory for per-run temp folders */
  tempRoot: string;
  timeoutMs: number;
  sandbox: SandboxMode;
  dockerImage: string;
  maxOutputBytes?: number;
}

export interface MutationInput {
  /** module name the learner's tests import (Python) / the file the globals come from (JavaScript) */
  module: string;
  /** "reference" first, then "mutant:<id>" — source code of each version of the code under test */
  subjects: { id: string; code: string }[];
}

export interface TestSpecInput {
  solutionPath: string;
  tests: TestCase[];
  quality: QualityRule[];
  bonus: BonusObjective[];
  /** test-writing missions: the learner's file holds tests that run against every subject */
  mutation?: MutationInput;
}

/** Execution input of a test-writing mission: the reference implementation first, then every mutant. */
export function mutationInputFor(challenge: CodeChallenge): MutationInput | undefined {
  const m = challenge.mutation;
  if (!m) return undefined;
  return { module: m.module, subjects: [{ id: 'reference', code: m.subjectCode }, ...m.mutants.map((x) => ({ id: `mutant:${x.id}`, code: x.code }))] };
}

/** Spec fields for a mutation run; subject files are written next to the spec (never into the mission folder). */
export function mutationSpec(input: TestSpecInput, withQuality: boolean): Record<string, unknown> {
  return {
    mode: 'mutation',
    module: input.mutation?.module,
    ...(withQuality ? { quality: input.quality, bonus: input.bonus.map((b) => ({ id: b.id, rule: b.rule })) } : {}),
  };
}

export interface CodeExecutor {
  readonly language: LanguageId;
  readonly sandbox: SandboxMode;
  runTests(runtime: RuntimeInfo, input: TestSpecInput, signal?: AbortSignal): Promise<ExecutionOutcome>;
  runProgram(runtime: RuntimeInfo, solutionPath: string, stdin: string | undefined, signal?: AbortSignal): Promise<ExecutionOutcome>;
}

export interface DockerArgsInput {
  name: string;
  image: string;
  workDir: string;
  harnessDir: string;
  outDir: string;
  harnessFile: string;
  /** interpreter command inside the container; defaults to isolated Python */
  command?: string[];
}

export const PYTHON_FLAGS = ['-I', '-B', '-X', 'utf8'];

/** Locked-down `docker run` arguments (SECURITY.md §2.2). Pure, unit-tested. */
export function buildDockerArgs(input: DockerArgsInput): string[] {
  const command = input.command ?? ['python', ...PYTHON_FLAGS];
  return [
    'run',
    '--rm',
    '-i',
    '--name',
    input.name,
    '--network',
    'none',
    '--read-only',
    '--tmpfs',
    '/tmp:rw,size=16m',
    '--memory',
    '256m',
    '--memory-swap',
    '256m',
    '--cpus',
    '1',
    '--pids-limit',
    '64',
    '--cap-drop',
    'ALL',
    '--security-opt',
    'no-new-privileges',
    '--user',
    '65534:65534',
    '-v',
    `${input.workDir}:/work:ro`,
    '-v',
    `${input.harnessDir}:/harness:ro`,
    '-v',
    `${input.outDir}:/out:rw`,
    '-w',
    '/work',
    input.image,
    ...command,
    `/harness/${input.harnessFile}`,
    '--spec',
    '/out/spec.json',
    '--out',
    '/out/result.json',
  ];
}

export interface HostCommand {
  command: string;
  args: string[];
  env?: Record<string, string>;
}

export abstract class HarnessExecutor implements CodeExecutor {
  abstract readonly language: LanguageId;

  constructor(protected readonly options: ExecutorOptions) {}

  get sandbox(): SandboxMode {
    return this.options.sandbox;
  }

  /** Command that starts the harness as a local process. */
  protected abstract hostCommand(runtime: RuntimeInfo, specPath: string, outPath: string): HostCommand;

  /** Interpreter command inside the Docker image (the harness path and spec flags are appended). */
  protected abstract containerCommand(): string[];

  runTests(runtime: RuntimeInfo, input: TestSpecInput, signal?: AbortSignal): Promise<ExecutionOutcome> {
    if (input.mutation) return this.execute(runtime, input.solutionPath, mutationSpec(input, true), signal, input.mutation.subjects);
    return this.execute(
      runtime,
      input.solutionPath,
      { mode: 'tests', tests: input.tests, quality: input.quality, bonus: input.bonus.map((b) => ({ id: b.id, rule: b.rule })) },
      signal,
    );
  }

  runProgram(runtime: RuntimeInfo, solutionPath: string, stdin: string | undefined, signal?: AbortSignal): Promise<ExecutionOutcome> {
    return this.execute(runtime, solutionPath, { mode: 'run', stdin: stdin ?? '' }, signal);
  }

  protected async execute(
    runtime: RuntimeInfo,
    solutionPath: string,
    partialSpec: Record<string, unknown>,
    signal?: AbortSignal,
    subjects?: { id: string; code: string }[],
  ): Promise<ExecutionOutcome> {
    await fsp.mkdir(this.options.tempRoot, { recursive: true });
    const runDir = await fsp.mkdtemp(path.join(this.options.tempRoot, 'run-'));
    const docker = this.options.sandbox === 'docker';
    const containerName = `ascend-${crypto.randomBytes(6).toString('hex')}`;
    const solutionInSandbox = docker ? `/work/${path.basename(solutionPath)}` : solutionPath;
    // Versions of the code under test live in the private run folder (mounted as /out in Docker).
    const extension = path.extname(solutionPath);
    const subjectSpec: { id: string; path: string }[] = [];
    for (const [index, subject] of (subjects ?? []).entries()) {
      const fileName = `subject-${index}${extension}`;
      await fsp.writeFile(path.join(runDir, fileName), subject.code, 'utf8');
      subjectSpec.push({ id: subject.id, path: docker ? `/out/${fileName}` : path.join(runDir, fileName) });
    }
    const spec = {
      ...partialSpec,
      ...(subjects ? { subjects: subjectSpec } : {}),
      solution: solutionInSandbox,
      limits: { outputChars: 20_000, wallSeconds: Math.floor(this.options.timeoutMs / 1000), memoryMb: 1024, cpuSeconds: 30 },
    };
    const specPath = path.join(runDir, 'spec.json');
    const outPath = path.join(runDir, 'result.json');
    try {
      await fsp.writeFile(specPath, JSON.stringify(spec), 'utf8');
      let exec: ExecResult;
      if (docker) {
        await fsp.chmod(runDir, 0o777).catch(() => undefined);
        const args = buildDockerArgs({
          name: containerName,
          image: this.options.dockerImage,
          workDir: path.dirname(solutionPath),
          harnessDir: path.dirname(this.options.harnessPath),
          outDir: runDir,
          harnessFile: path.basename(this.options.harnessPath),
          command: this.containerCommand(),
        });
        exec = await this.options.runner.run(
          {
            command: 'docker',
            args,
            cwd: runDir,
            timeoutMs: this.options.timeoutMs + 5000,
            maxOutputBytes: this.options.maxOutputBytes ?? 1_048_576,
            env: minimalEnv(),
          },
          signal,
        );
        if (exec.timedOut || exec.cancelled) await this.killContainer(containerName);
      } else {
        const cmd = this.hostCommand(runtime, specPath, outPath);
        exec = await this.options.runner.run(
          {
            command: cmd.command,
            args: cmd.args,
            cwd: path.dirname(solutionPath),
            timeoutMs: this.options.timeoutMs,
            maxOutputBytes: this.options.maxOutputBytes ?? 1_048_576,
            env: { ...minimalEnv(), ...(runtime.env ?? {}), ...(cmd.env ?? {}) },
          },
          signal,
        );
      }
      return await this.collect(exec, outPath);
    } finally {
      await fsp.rm(runDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  private async killContainer(name: string): Promise<void> {
    await this.options.runner.run({ command: 'docker', args: ['kill', name], cwd: this.options.tempRoot, timeoutMs: 8000, maxOutputBytes: 4096, env: minimalEnv() });
  }

  private async collect(exec: ExecResult, outPath: string): Promise<ExecutionOutcome> {
    let result: HarnessResult | null = null;
    try {
      result = JSON.parse(await fsp.readFile(outPath, 'utf8')) as HarnessResult;
    } catch {
      result = null;
    }
    const base = {
      timedOut: exec.timedOut,
      cancelled: exec.cancelled,
      truncated: exec.truncated,
      durationMs: exec.durationMs,
      ...(exec.stderr ? { stderr: exec.stderr.slice(0, 4000) } : {}),
    };
    if (exec.spawnError) return { ...base, result, failure: `Could not start the runtime: ${exec.spawnError}` };
    if (!result) {
      if (exec.timedOut) return { ...base, result: null, failure: 'The run exceeded the time limit before producing results.' };
      if (exec.cancelled) return { ...base, result: null, failure: 'Run cancelled.' };
      if (exec.truncated) return { ...base, result: null, failure: 'The program produced too much output and was stopped.' };
      return { ...base, result: null, failure: `The test runner exited unexpectedly (exit code ${exec.exitCode}).` };
    }
    if (!result.complete && result.currentTest) {
      // Process was killed while a test ran: attribute the timeout to that test.
      result.tests.push({
        id: result.currentTest,
        status: 'timeout',
        message: exec.timedOut
          ? 'The run hit the overall time limit while this test was running — possible endless loop.'
          : 'The program stopped the test runner while this test was running.',
      });
      result.currentTest = null;
    }
    return { ...base, result };
  }
}
