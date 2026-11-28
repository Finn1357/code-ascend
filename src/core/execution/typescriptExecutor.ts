/**
 * TypeScript missions: strict type check + quality rules in the host (TsTools, loaded lazily), then the
 * type-erased JavaScript runs in the Node harness. Erasure keeps every position, so error lines in the
 * harness result point at the learner's .ts file. Type errors are reported as the `typecheck` quality result:
 * the code still runs, but a mission is only solved when the type checker is satisfied too.
 */
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import type { TsTools } from '../analysis/typescript';
import type { LanguageId } from '../content/languages';
import type { ExecutionOutcome } from './harnessTypes';
import type { ExecutorOptions, TestSpecInput } from './harnessExecutor';
import { NodeExecutor, syntaxOutcome } from './nodeExecutor';
import type { RuntimeInfo } from './runtimeInfo';

export class TypeScriptExecutor extends NodeExecutor {
  override readonly language: LanguageId = 'typescript';

  constructor(
    options: ExecutorOptions,
    private readonly tools: TsTools,
  ) {
    super(options);
  }

  /** Writes the erased JavaScript to a private temp folder and runs `fn` with its path. */
  private async withErasedFile<T>(sourcePath: string, js: string, fn: (jsPath: string) => Promise<T>): Promise<T> {
    await fsp.mkdir(this.options.tempRoot, { recursive: true });
    const dir = await fsp.mkdtemp(path.join(this.options.tempRoot, 'ts-'));
    const jsPath = path.join(dir, `${path.basename(sourcePath, path.extname(sourcePath))}.js`);
    try {
      await fsp.writeFile(jsPath, js, 'utf8');
      return await fn(jsPath);
    } finally {
      await fsp.rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  override async runTests(runtime: RuntimeInfo, input: TestSpecInput, signal?: AbortSignal): Promise<ExecutionOutcome> {
    if (input.mutation) {
      // Test-writing needs a type check across the learner's file and the code under test — not built yet.
      return { result: null, timedOut: false, cancelled: false, truncated: false, durationMs: 0, failure: 'Test-writing missions are not available for TypeScript yet.' };
    }
    const source = await fsp.readFile(input.solutionPath, 'utf8');
    const report = this.tools.analyzeTypeScript(
      source,
      input.quality,
      input.bonus.map((b) => ({ id: b.id, rule: b.rule })),
    );
    if (report.syntax || report.js === undefined) return syntaxOutcome(report.syntax ?? { type: 'SyntaxError', message: 'Could not compile.', line: null, column: null, text: '' });
    const outcome = await this.withErasedFile(input.solutionPath, report.js, (jsPath) => this.execute(runtime, jsPath, { mode: 'tests', tests: input.tests }, signal));
    if (outcome.result && outcome.result.status === 'ok') {
      outcome.result.quality = report.quality;
      outcome.result.bonus = report.bonus;
    }
    return outcome;
  }

  override async runProgram(runtime: RuntimeInfo, solutionPath: string, stdin: string | undefined, signal?: AbortSignal): Promise<ExecutionOutcome> {
    const erased = this.tools.eraseTypeScript(await fsp.readFile(solutionPath, 'utf8'));
    if ('syntax' in erased) return syntaxOutcome(erased.syntax);
    return this.withErasedFile(solutionPath, erased.js, (jsPath) => this.execute(runtime, jsPath, { mode: 'run', stdin: stdin ?? '' }, signal));
  }
}
