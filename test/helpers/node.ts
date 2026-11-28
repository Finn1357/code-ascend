/** Shared helpers for tests that run the Node harness. The test process itself is Node, so a runtime always exists. */
import path from 'node:path';
import { tools } from '../../src/core/analysis/typescript';
import type { CodeExecutor } from '../../src/core/execution/harnessExecutor';
import { TypeScriptExecutor } from '../../src/core/execution/typescriptExecutor';
import { NodeExecutor } from '../../src/core/execution/nodeExecutor';
import { detectNode } from '../../src/core/execution/nodeRuntime';
import { LocalProcessRunner } from '../../src/core/execution/processRunner';
import type { RuntimeInfo } from '../../src/core/execution/runtimeInfo';
import { ROOT } from './python';

export const NODE_HARNESS = path.join(ROOT, 'runtime', 'node', 'ascend_harness.cjs');

let cached: Promise<RuntimeInfo | null> | undefined;

export function findNode(): Promise<RuntimeInfo | null> {
  cached ??= (async () => {
    const result = await detectNode(new LocalProcessRunner(), process.env.ASCEND_NODE);
    if (!result.ok) {
      console.warn(`[tests] Node not available — Node-dependent tests are skipped. ${result.message}`);
      return null;
    }
    return result.runtime;
  })();
  return cached;
}

const options = (tempRoot: string, timeoutMs: number) => ({
  runner: new LocalProcessRunner(),
  harnessPath: NODE_HARNESS,
  tempRoot,
  timeoutMs,
  sandbox: 'process' as const,
  dockerImage: 'node:22-alpine',
});

export function nodeExecutor(tempRoot: string, timeoutMs = 15000): CodeExecutor {
  return new NodeExecutor(options(tempRoot, timeoutMs));
}

/** TypeScript executor with the compiler loaded directly from node_modules (the extension loads dist/ts/ts-tools.js). */
export function typescriptExecutor(tempRoot: string, timeoutMs = 15000): CodeExecutor {
  return new TypeScriptExecutor(options(tempRoot, timeoutMs), tools);
}
