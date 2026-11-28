/**
 * Runs the trusted Node harness (runtime/node/ascend_harness.cjs) against learner JavaScript.
 * Syntax and quality rules are checked statically in the host first (src/core/analysis/javascript.ts):
 * a file with a syntax error never starts a process.
 */
import { promises as fsp } from 'node:fs';
import { analyzeJavaScript, parseJavaScript } from '../analysis/javascript';
import type { LanguageId } from '../content/languages';
import type { ExecutionOutcome, HarnessResult, HarnessSyntax } from './harnessTypes';
import { HarnessExecutor, mutationSpec, type HostCommand, type TestSpecInput } from './harnessExecutor';
import type { RuntimeInfo } from './runtimeInfo';

/** Heap cap for learner programs (the overall wall-clock timeout and output cap still apply). */
export const NODE_FLAGS = ['--max-old-space-size=512'];

export function syntaxOutcome(syntax: HarnessSyntax): ExecutionOutcome {
  const result: HarnessResult = { version: 1, status: 'syntax-error', complete: true, tests: [], quality: [], bonus: [], currentTest: null, syntax };
  return { result, timedOut: false, cancelled: false, truncated: false, durationMs: 0 };
}

export class NodeExecutor extends HarnessExecutor {
  readonly language: LanguageId = 'javascript';

  protected hostCommand(runtime: RuntimeInfo, specPath: string, outPath: string): HostCommand {
    return { command: runtime.executable, args: [...NODE_FLAGS, this.options.harnessPath, '--spec', specPath, '--out', outPath] };
  }

  protected containerCommand(): string[] {
    return ['node', ...NODE_FLAGS];
  }

  override async runTests(runtime: RuntimeInfo, input: TestSpecInput, signal?: AbortSignal): Promise<ExecutionOutcome> {
    const source = await fsp.readFile(input.solutionPath, 'utf8');
    const report = analyzeJavaScript(
      source,
      input.quality,
      input.bonus.map((b) => ({ id: b.id, rule: b.rule })),
    );
    if (report.syntax) return syntaxOutcome(report.syntax);
    const outcome = input.mutation
      ? await this.execute(runtime, input.solutionPath, mutationSpec(input, false), signal, input.mutation.subjects)
      : await this.execute(runtime, input.solutionPath, { mode: 'tests', tests: input.tests }, signal);
    if (outcome.result && outcome.result.status === 'ok') {
      outcome.result.quality = report.quality;
      outcome.result.bonus = report.bonus;
    }
    return outcome;
  }

  override async runProgram(runtime: RuntimeInfo, solutionPath: string, stdin: string | undefined, signal?: AbortSignal): Promise<ExecutionOutcome> {
    const parsed = parseJavaScript(await fsp.readFile(solutionPath, 'utf8'));
    if (!parsed.ok) return syntaxOutcome(parsed.syntax);
    return this.execute(runtime, solutionPath, { mode: 'run', stdin: stdin ?? '' }, signal);
  }
}
