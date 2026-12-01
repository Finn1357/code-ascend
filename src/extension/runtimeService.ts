/**
 * Runtime availability per language + Workspace Trust gate + executor construction from machine-scoped settings.
 */
import * as vscode from 'vscode';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { TsTools } from '../core/analysis/typescript';
import { LANGUAGE_INFO, LANGUAGES, RUNTIME_OF, type LanguageId } from '../core/content/languages';
import { DEFAULT_DOCKER_IMAGES, HARNESS_PATHS, createExecutor } from '../core/execution/executors';
import type { CodeExecutor, SandboxMode } from '../core/execution/harnessExecutor';
import { detectJava } from '../core/execution/javaRuntime';
import { detectNode, embeddedNodeCandidate } from '../core/execution/nodeRuntime';
import { LocalProcessRunner, minimalEnv } from '../core/execution/processRunner';
import { detectPython } from '../core/execution/pythonRuntime';
import type { DetectResult, RuntimeInfo } from '../core/execution/runtimeInfo';
import type { RuntimeView } from '../shared/viewModels';

export class RuntimeUnavailable extends Error {
  constructor(
    message: string,
    readonly reason: 'restricted' | 'missing' | 'error',
  ) {
    super(message);
  }
}

interface LanguageState {
  runtime?: RuntimeInfo;
  view: RuntimeView;
  detecting?: Promise<void>;
}

const SETTING_PATH: Record<LanguageId, string> = { python: 'pythonPath', javascript: 'nodePath', typescript: 'nodePath', java: 'javaPath' };
const SETTING_IMAGE: Record<LanguageId, string> = { python: 'dockerImage', javascript: 'nodeDockerImage', typescript: 'nodeDockerImage', java: 'javaDockerImage' };

export class RuntimeService {
  private readonly runner = new LocalProcessRunner();
  private readonly states = new Map<LanguageId, LanguageState>();
  private tsTools: TsTools | undefined;

  /** Loads the TypeScript compiler bundle on first use (kept out of dist/extension.js for fast activation). */
  private readonly loadTsTools = (): TsTools => {
    this.tsTools ??= (createRequire(__filename)(path.join(this.extensionPath, 'dist', 'ts', 'ts-tools.js')) as { tools: TsTools }).tools;
    return this.tsTools;
  };

  constructor(
    private readonly extensionPath: string,
    private readonly tempRoot: string,
    private readonly onChange: () => void,
  ) {}

  private config(language: LanguageId) {
    const c = vscode.workspace.getConfiguration('codeAscend.execution');
    const sandbox = (c.get<string>('sandbox') === 'docker' ? 'docker' : 'process') as SandboxMode;
    const timeout = Math.min(60, Math.max(2, c.get<number>('timeoutSeconds') ?? 10));
    return {
      runtimePath: c.get<string>(SETTING_PATH[language]) ?? '',
      sandbox,
      dockerImage: c.get<string>(SETTING_IMAGE[language]) || DEFAULT_DOCKER_IMAGES[language],
      // the JVM starts and compiles first — Java runs get at least 20 s
      timeoutMs: (language === 'java' ? Math.max(timeout, 20) : timeout) * 1000,
    };
  }

  private state(language: LanguageId): LanguageState {
    let s = this.states.get(language);
    if (!s) {
      s = { view: { status: 'unknown', sandbox: 'process' } };
      this.states.set(language, s);
    }
    return s;
  }

  status(language: LanguageId): RuntimeView {
    if (!vscode.workspace.isTrusted) {
      return {
        ...this.state(language).view,
        status: 'restricted',
        message: 'Restricted Mode: running code is disabled until you trust this workspace.',
      };
    }
    return { ...this.state(language).view, sandbox: this.config(language).sandbox };
  }

  /** Status of every supported language (used for the app state). */
  get statuses(): Record<LanguageId, RuntimeView> {
    return Object.fromEntries(LANGUAGES.map((l) => [l, this.status(l)])) as Record<LanguageId, RuntimeView>;
  }

  detect(language: LanguageId, force = false): Promise<void> {
    const s = this.state(language);
    if (s.detecting && !force) return s.detecting;
    s.view = { ...s.view, status: 'checking' };
    this.onChange();
    const detecting = (async () => {
      const cfg = this.config(language);
      if (cfg.sandbox === 'docker') {
        const probe = await this.runner.run({
          command: 'docker',
          args: ['version', '--format', '{{.Server.Version}}'],
          cwd: this.tempRoot,
          timeoutMs: 8000,
          maxOutputBytes: 8192,
          env: minimalEnv(),
        });
        if (probe.exitCode === 0) {
          s.runtime = { language, executable: 'docker', version: `docker ${cfg.dockerImage}`, source: 'docker' };
          s.view = { status: 'ready', version: cfg.dockerImage, command: `docker ${probe.stdout.trim()}`, sandbox: 'docker' };
        } else {
          s.runtime = undefined;
          s.view = {
            status: 'missing',
            sandbox: 'docker',
            message: 'Docker sandbox selected, but the Docker daemon is not reachable. Start Docker or switch codeAscend.execution.sandbox to "process".',
          };
        }
      } else {
        const result: DetectResult =
          RUNTIME_OF[language] === 'python'
            ? await detectPython(this.runner, cfg.runtimePath)
            : RUNTIME_OF[language] === 'java'
              ? await detectJava(this.runner, cfg.runtimePath)
              : await detectNode(this.runner, cfg.runtimePath, embeddedNodeCandidate(process.execPath));
        if (result.ok) {
          s.runtime = { ...result.runtime, language };
          s.view = { status: 'ready', version: result.runtime.version, command: result.runtime.source, sandbox: 'process' };
        } else {
          s.runtime = undefined;
          s.view = { status: 'missing', sandbox: 'process', message: result.message };
        }
      }
      this.onChange();
    })().finally(() => {
      s.detecting = undefined;
    });
    s.detecting = detecting;
    return detecting;
  }

  async detectAll(languages: readonly LanguageId[], force = false): Promise<void> {
    await Promise.all(languages.map((l) => this.detect(l, force)));
  }

  async ensureReady(language: LanguageId): Promise<{ runtime: RuntimeInfo; executor: CodeExecutor }> {
    if (!vscode.workspace.isTrusted) {
      throw new RuntimeUnavailable('Running code requires a trusted workspace. Lessons and quizzes still work in Restricted Mode.', 'restricted');
    }
    const s = this.state(language);
    if (!s.runtime) await this.detect(language);
    if (!s.runtime) throw new RuntimeUnavailable(s.view.message ?? `${LANGUAGE_INFO[language].title} runtime was not found.`, 'missing');
    const cfg = this.config(language);
    const executor = createExecutor(
      language,
      {
        runner: this.runner,
        harnessPath: path.join(this.extensionPath, ...HARNESS_PATHS[language]),
        tempRoot: this.tempRoot,
        timeoutMs: cfg.timeoutMs,
        sandbox: cfg.sandbox,
        dockerImage: cfg.dockerImage,
      },
      { tsTools: this.loadTsTools },
    );
    return { runtime: s.runtime, executor };
  }

  /** The runtime detected for a language so far (no detection is started). */
  detected(language: LanguageId): RuntimeInfo | undefined {
    return this.state(language).runtime;
  }

  /** The TypeScript tools (compiler, erasure), loaded on first use. */
  typescriptTools(): TsTools {
    return this.loadTsTools();
  }

  invalidate(language?: LanguageId): void {
    for (const l of language ? [language] : LANGUAGES) {
      const s = this.state(l);
      s.runtime = undefined;
      s.view = { status: 'unknown', sandbox: this.config(l).sandbox };
    }
  }
}
