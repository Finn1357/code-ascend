/**
 * TypeScript missions: strict type check + quality rules in the host (TsTools, loaded lazily), then the
 * type-erased JavaScript runs in the Node harness. Erasure keeps every position, so error lines in the
 * harness result point at the learner's .ts file. Type errors are reported as the `typecheck` quality result:
 * the code still runs, but a mission is only solved when the type checker is satisfied too.
 *
 * Since 0.8.0 (ADR 0011) all .ts files of a mission folder are checked together (imports between them
 * are type-checked), erased one by one, converted from ES modules to CommonJS line-preservingly and run
 * from a private temp folder. Test-writing missions check the learner's tests together with the code
 * under test and the `test`/`assert` declarations; every mutant is erased the same way.
 */
import path from 'node:path';
import type { TsFile, TsTools } from '../analysis/typescript';
import type { LanguageId } from '../content/languages';
import type { ExecutionOutcome } from './harnessTypes';
import { mutationSpec, type ExecutorOptions, type TestSpecInput } from './harnessExecutor';
import { convertModules, failureOutcome, siblingFiles, siblingSyntax, withPreparedMission, type PreparedFile } from './missionFiles';
import { NodeExecutor, syntaxOutcome } from './nodeExecutor';
import type { RuntimeInfo } from './runtimeInfo';

const toJsName = (name: string) => name.replace(/\.ts$/, '.js');
/** `import … from './types.ts'` (the form Node runs natively) loads the erased `types.js` in the run folder. */
const tsSpecifier = (specifier: string) => (specifier.startsWith('.') ? specifier.replace(/\.ts$/, '.js') : specifier);

export class TypeScriptExecutor extends NodeExecutor {
  override readonly language: LanguageId = 'typescript';

  constructor(
    options: ExecutorOptions,
    private readonly tools: TsTools,
  ) {
    super(options);
  }

  /** Erases one piece of TypeScript and converts its module syntax (used for test-writing subjects). */
  private eraseAndConvert(code: string): { code: string } | { failure: string } {
    const erased = this.tools.eraseTypeScript(code);
    if ('syntax' in erased) return { failure: `Code under test does not compile: ${erased.syntax.message}` };
    const converted = convertModules([{ name: 'subject.js', code: erased.js }], 'subject.js', undefined, tsSpecifier);
    return converted.ok ? { code: converted.files[0]!.code } : { failure: `Code under test: ${converted.syntax.message}` };
  }

  override async runTests(runtime: RuntimeInfo, input: TestSpecInput, signal?: AbortSignal): Promise<ExecutionOutcome> {
    const subjectName = input.mutation ? `${input.mutation.module}.ts` : undefined;
    // In test-writing missions the folder also holds a pristine copy of the code under test; the grader
    // uses the subject from the mission itself instead, so that copy is left out.
    const files = await siblingFiles(input.solutionPath, '.ts', (n) => n === subjectName);
    const [main, ...others] = files as [PreparedFile, ...PreparedFile[]];
    const reference = input.mutation?.subjects.find((s) => s.id === 'reference');
    const checkOthers: TsFile[] = [...others.map((f) => ({ name: f.name, text: f.code })), ...(subjectName && reference ? [{ name: subjectName, text: reference.code }] : [])];
    const report = this.tools.analyzeTypeScriptProject(
      { name: main.name, text: main.code },
      checkOthers,
      input.quality,
      input.bonus.map((b) => ({ id: b.id, rule: b.rule })),
      { testing: !!input.mutation },
    );
    if (report.syntax || !report.erased) {
      return syntaxOutcome(siblingSyntax(report.syntax ?? { type: 'SyntaxError', message: 'Could not compile.', line: null, column: null, text: '' }, report.syntaxFile ?? main.name, main.name));
    }
    const erased = files.map((f) => ({ name: f.name, code: report.erased![f.name]! }));
    const converted = convertModules(erased, main.name, toJsName, tsSpecifier);
    if (!converted.ok) return syntaxOutcome(converted.syntax);

    let subjects: { id: string; code: string }[] | undefined;
    if (input.mutation) {
      subjects = [];
      for (const s of input.mutation.subjects) {
        const js = this.eraseAndConvert(s.code);
        if ('failure' in js) return failureOutcome(`${js.failure} (${s.id}) — this is a content bug.`);
        subjects.push({ id: s.id, code: js.code });
      }
    }
    const outcome = await withPreparedMission(this.options.tempRoot, converted.files, toJsName(main.name), (jsPath) =>
      input.mutation && subjects
        ? this.execute(runtime, jsPath, mutationSpec({ ...input, mutation: { ...input.mutation, subjects } }, false), signal, subjects)
        : this.execute(runtime, jsPath, { mode: 'tests', tests: input.tests }, signal),
    );
    if (outcome.result && outcome.result.status === 'ok') {
      outcome.result.quality = report.quality;
      outcome.result.bonus = report.bonus;
    }
    return outcome;
  }

  override async runProgram(runtime: RuntimeInfo, solutionPath: string, stdin: string | undefined, signal?: AbortSignal): Promise<ExecutionOutcome> {
    const files = await siblingFiles(solutionPath, '.ts');
    const mainName = path.basename(solutionPath);
    const erased: PreparedFile[] = [];
    for (const f of files) {
      const e = this.tools.eraseTypeScript(f.code);
      if ('syntax' in e) return syntaxOutcome(siblingSyntax(e.syntax, f.name, mainName));
      erased.push({ name: f.name, code: e.js });
    }
    const converted = convertModules(erased, mainName, toJsName, tsSpecifier);
    if (!converted.ok) return syntaxOutcome(converted.syntax);
    return withPreparedMission(this.options.tempRoot, converted.files, toJsName(mainName), (jsPath) => this.execute(runtime, jsPath, { mode: 'run', stdin: stdin ?? '' }, signal));
  }
}
