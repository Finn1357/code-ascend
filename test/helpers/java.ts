/** Shared helpers for tests that need a real JDK (Phase 4, ADR 0014). Without one, Java tests are skipped with a message. */
import path from 'node:path';
import { JavaExecutor } from '../../src/core/execution/javaExecutor';
import { detectJava } from '../../src/core/execution/javaRuntime';
import { LocalProcessRunner } from '../../src/core/execution/processRunner';
import type { RuntimeInfo } from '../../src/core/execution/runtimeInfo';
import { ROOT } from './python';

export const JAVA_HARNESS = path.join(ROOT, 'runtime', 'java', 'AscendHarness.java');

let cached: Promise<RuntimeInfo | null> | undefined;

/** `ASCEND_JAVA` overrides detection (the path of a JDK's java executable). */
export function findJava(): Promise<RuntimeInfo | null> {
  cached ??= (async () => {
    const result = await detectJava(new LocalProcessRunner(), process.env.ASCEND_JAVA);
    if (!result.ok) {
      console.warn(`[tests] Java not available — Java-dependent tests are skipped. ${result.message}`);
      return null;
    }
    return result.runtime;
  })();
  return cached;
}

export function javaExecutor(tempRoot: string, timeoutMs = 30000): JavaExecutor {
  return new JavaExecutor({
    runner: new LocalProcessRunner(),
    harnessPath: JAVA_HARNESS,
    tempRoot,
    timeoutMs,
    sandbox: 'process',
    dockerImage: 'eclipse-temurin:21-jdk',
  });
}
