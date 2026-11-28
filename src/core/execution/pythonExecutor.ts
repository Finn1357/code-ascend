/**
 * Runs the trusted Python harness against learner code (restricted local process or Docker).
 * Static checks (syntax, AST quality rules) happen inside the Python harness itself.
 */
import { HarnessExecutor, PYTHON_FLAGS, type HostCommand } from './harnessExecutor';
import type { RuntimeInfo } from './runtimeInfo';

export { buildDockerArgs, type DockerArgsInput, type ExecutorOptions, type SandboxMode, type TestSpecInput } from './harnessExecutor';

export class PythonExecutor extends HarnessExecutor {
  readonly language = 'python' as const;

  protected hostCommand(runtime: RuntimeInfo, specPath: string, outPath: string): HostCommand {
    return { command: runtime.executable, args: [...PYTHON_FLAGS, this.options.harnessPath, '--spec', specPath, '--out', outPath] };
  }

  protected containerCommand(): string[] {
    return ['python', ...PYTHON_FLAGS];
  }
}
