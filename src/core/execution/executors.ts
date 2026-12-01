/** Language → executor / harness mapping. */
import type { TsTools } from '../analysis/typescript';
import type { LanguageId } from '../content/languages';
import type { CodeExecutor, ExecutorOptions } from './harnessExecutor';
import { JavaExecutor } from './javaExecutor';
import { NodeExecutor } from './nodeExecutor';
import { PythonExecutor } from './pythonExecutor';
import { TypeScriptExecutor } from './typescriptExecutor';

/** Harness location relative to the extension root. TypeScript runs on the Node harness after type erasure. */
export const HARNESS_PATHS: Record<LanguageId, string[]> = {
  python: ['runtime', 'python', 'ascend_harness.py'],
  javascript: ['runtime', 'node', 'ascend_harness.cjs'],
  typescript: ['runtime', 'node', 'ascend_harness.cjs'],
  java: ['runtime', 'java', 'AscendHarness.java'],
};

/** Default Docker images per language (overridable via machine-scoped settings). */
export const DEFAULT_DOCKER_IMAGES: Record<LanguageId, string> = {
  python: 'python:3.12-alpine',
  javascript: 'node:22-alpine',
  typescript: 'node:22-alpine',
  java: 'eclipse-temurin:21-jdk',
};

export interface ExecutorDeps {
  /** required for TypeScript (the compiler is loaded lazily by the host) */
  tsTools?: () => TsTools;
}

export function createExecutor(language: LanguageId, options: ExecutorOptions, deps: ExecutorDeps = {}): CodeExecutor {
  switch (language) {
    case 'python':
      return new PythonExecutor(options);
    case 'javascript':
      return new NodeExecutor(options);
    case 'typescript': {
      if (!deps.tsTools) throw new Error('TypeScript tools are not available.');
      return new TypeScriptExecutor(options, deps.tsTools());
    }
    case 'java':
      return new JavaExecutor(options);
  }
}
