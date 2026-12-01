/**
 * Java missions (Phase 4, ADR 0014): the trusted harness `runtime/java/AscendHarness.java` runs in
 * single-file source mode, compiles the learner's files in memory (javax.tools) and runs the declarative
 * tests by reflection. Compile errors are reported like syntax errors, with file, line and column.
 */
import { HarnessExecutor, type HostCommand } from './harnessExecutor';
import type { RuntimeInfo } from './runtimeInfo';

/** JVM flags: bounded heap and stack, fast start-up, UTF-8 everywhere. */
export const JAVA_FLAGS = ['-Xmx512m', '-Xss8m', '-XX:+UseSerialGC', '-XX:TieredStopAtLevel=1', '-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8'];

export class JavaExecutor extends HarnessExecutor {
  readonly language = 'java' as const;

  protected hostCommand(runtime: RuntimeInfo, specPath: string, outPath: string): HostCommand {
    return { command: runtime.executable, args: [...JAVA_FLAGS, this.options.harnessPath, '--spec', specPath, '--out', outPath] };
  }

  protected containerCommand(): string[] {
    return ['java', ...JAVA_FLAGS];
  }
}
