/**
 * Runs the trusted Node harness (runtime/node/ascend_harness.cjs) against learner JavaScript.
 * Syntax and quality rules are checked statically in the host first (src/core/analysis/javascript.ts):
 * a file with a syntax error never starts a process.
 *
 * Since 0.8.0 mission files may use ES modules: if any .js file of the mission uses `import`/`export`,
 * all of them are converted to CommonJS (line-preserving) and run from a private temp folder.
 */
import path from 'node:path';
import { analyzeJavaScript, parseJavaScript } from '../analysis/javascript';
import type { LanguageId } from '../content/languages';
import type { ExecutionOutcome, HarnessResult, HarnessSyntax } from './harnessTypes';
import { HarnessExecutor, mutationSpec, type HostCommand, type TestSpecInput } from './harnessExecutor';
import { convertModules, siblingFiles, withPreparedMission } from './missionFiles';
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

  /**
   * Runs `fn` with the path to execute: the learner's own file for plain scripts, or the converted
   * copy in a temp folder when any mission file uses ES modules.
   */
  private async withModules(solutionPath: string, fn: (runPath: string) => Promise<ExecutionOutcome>): Promise<ExecutionOutcome> {
    const files = await siblingFiles(solutionPath, '.js');
    const mainName = path.basename(solutionPath);
    const converted = convertModules(files, mainName);
    if (!converted.ok) return syntaxOutcome(converted.syntax);
    if (!converted.anyModule) return fn(solutionPath);
    return withPreparedMission(this.options.tempRoot, converted.files, mainName, fn);
  }

  override async runTests(runtime: RuntimeInfo, input: TestSpecInput, signal?: AbortSignal): Promise<ExecutionOutcome> {
    const files = await siblingFiles(input.solutionPath, '.js');
    const report = analyzeJavaScript(
      files[0]!.code,
      input.quality,
      input.bonus.map((b) => ({ id: b.id, rule: b.rule })),
    );
    if (report.syntax) return syntaxOutcome(report.syntax);
    const outcome = await this.withModules(input.solutionPath, (runPath) =>
      input.mutation
        ? this.execute(runtime, runPath, mutationSpec(input, false), signal, input.mutation.subjects)
        : this.execute(runtime, runPath, { mode: 'tests', tests: input.tests }, signal),
    );
    if (outcome.result && outcome.result.status === 'ok') {
      outcome.result.quality = report.quality;
      outcome.result.bonus = report.bonus;
    }
    return outcome;
  }

  override async runProgram(runtime: RuntimeInfo, solutionPath: string, stdin: string | undefined, signal?: AbortSignal): Promise<ExecutionOutcome> {
    const files = await siblingFiles(solutionPath, '.js');
    const parsed = parseJavaScript(files[0]!.code);
    if (!parsed.ok) return syntaxOutcome(parsed.syntax);
    return this.withModules(solutionPath, (runPath) => this.execute(runtime, runPath, { mode: 'run', stdin: stdin ?? '' }, signal));
  }
}
