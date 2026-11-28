/**
 * Materialises mission files in the extension's global storage and opens them in real editors.
 * Existing learner work is never overwritten without an explicit reset.
 */
import * as vscode from 'vscode';
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { TS_ENV_DECLARATIONS, TS_ENV_FILE, TS_MISSION_TSCONFIG } from '../core/analysis/tsEnv';
import { LANGUAGE_INFO, LANGUAGES, type LanguageId } from '../core/content/languages';
import type { CodeChallenge } from '../core/content/schema';
import type { Evaluation } from '../core/challenges/evaluator';

export const CONTEXT_IS_CHALLENGE_FILE = 'codeAscend.isChallengeFile';

const SANDBOX_STARTERS: Record<LanguageId, string> = {
  python: `# CODE//ASCEND — Sandbox
# Experiment freely. Nothing here is graded and nothing gives XP.
# Run it with the ▶ button in the Command Center sandbox view.

signal = "hello, grid"
print(signal.upper())
`,
  javascript: `// CODE//ASCEND — Sandbox
// Experiment freely. Nothing here is graded and nothing gives XP.
// Run it with the ▶ button in the Command Center sandbox view.

const signal = 'hello, grid';
console.log(signal.toUpperCase());
`,
  typescript: `// CODE//ASCEND — Sandbox
// Experiment freely. Nothing here is graded and nothing gives XP.
// Type errors show up right here in the editor; ▶ in the sandbox view runs the code.

const signal: string = 'hello, grid';
const strength: number = signal.length * 7;
console.log(signal.toUpperCase(), strength);
`,
};

/**
 * Each JavaScript mission folder is its own small project for VS Code's JS language service:
 * otherwise top-level names of different (script) mission files would clash ("Cannot redeclare…"),
 * and DOM globals such as `name` would collide with learner variables.
 */
const JSCONFIG = `${JSON.stringify({ compilerOptions: { target: 'ES2022', lib: ['ES2022'], checkJs: false }, include: ['*.js'] }, null, 2)}\n`;

/** TypeScript mission folders get the grader's exact compiler settings plus the harness globals. */
const TSCONFIG = `${JSON.stringify(TS_MISSION_TSCONFIG, null, 2)}\n`;

const PROJECT_FILES = new Set(['jsconfig.json', 'tsconfig.json', TS_ENV_FILE]);

export class ChallengeWorkspace implements vscode.Disposable {
  readonly root: string;
  private readonly diagnostics = vscode.languages.createDiagnosticCollection('CODE//ASCEND');
  private readonly disposables: vscode.Disposable[] = [this.diagnostics];

  constructor(storageDir: string) {
    this.root = path.join(storageDir, 'workspaces');
    this.disposables.push(vscode.window.onDidChangeActiveTextEditor(() => this.updateContext()));
    this.updateContext();
  }

  fileFor(challenge: CodeChallenge): string {
    // Python files must be importable module names (underscores); JavaScript keeps kebab-case.
    const base = challenge.language === 'python' ? challenge.localId.replace(/-/g, '_') : challenge.localId;
    return path.join(this.root, challenge.packId, challenge.localId, `${base}${LANGUAGE_INFO[challenge.language].extension}`);
  }

  sandboxFile(language: LanguageId): string {
    // TypeScript gets its own folder so its tsconfig.json does not interfere with the JavaScript sandbox.
    const dir = language === 'typescript' ? path.join(this.root, 'sandbox', 'ts') : path.join(this.root, 'sandbox');
    return path.join(dir, `sandbox${LANGUAGE_INFO[language].extension}`);
  }

  private async writeIfMissing(file: string, content: string): Promise<void> {
    try {
      await fsp.access(file);
    } catch {
      await fsp.writeFile(file, content, 'utf8');
    }
  }

  private async ensureProjectConfig(file: string, language: LanguageId): Promise<void> {
    const dir = path.dirname(file);
    if (language === 'javascript') await this.writeIfMissing(path.join(dir, 'jsconfig.json'), JSCONFIG);
    if (language === 'typescript') {
      await this.writeIfMissing(path.join(dir, 'tsconfig.json'), TSCONFIG);
      await this.writeIfMissing(path.join(dir, TS_ENV_FILE), TS_ENV_DECLARATIONS);
    }
  }

  get scratchDir(): string {
    return path.join(this.root, '.scratch');
  }

  async ensureFile(challenge: CodeChallenge): Promise<string> {
    const file = this.fileFor(challenge);
    await fsp.mkdir(path.dirname(file), { recursive: true });
    try {
      await fsp.access(file);
    } catch {
      await fsp.writeFile(file, challenge.starterCode, 'utf8');
    }
    await this.ensureProjectConfig(file, challenge.language);
    await this.writeSubject(challenge);
    return file;
  }

  /** Test-writing: the code under test sits next to the learner's tests, readable and importable (always the pristine version). */
  private async writeSubject(challenge: CodeChallenge): Promise<void> {
    if (!challenge.mutation) return;
    const subject = path.join(path.dirname(this.fileFor(challenge)), `${challenge.mutation.module}${LANGUAGE_INFO[challenge.language].extension}`);
    await fsp.writeFile(subject, challenge.mutation.subjectCode, 'utf8');
  }

  async reset(challenge: CodeChallenge): Promise<string> {
    const file = this.fileFor(challenge);
    await fsp.mkdir(path.dirname(file), { recursive: true });
    const doc = vscode.workspace.textDocuments.find((d) => d.uri.fsPath === file);
    if (doc) {
      const edit = new vscode.WorkspaceEdit();
      edit.replace(doc.uri, new vscode.Range(0, 0, doc.lineCount, 0), challenge.starterCode);
      await vscode.workspace.applyEdit(edit);
      await doc.save();
    } else {
      await fsp.writeFile(file, challenge.starterCode, 'utf8');
    }
    this.diagnostics.delete(vscode.Uri.file(file));
    await this.writeSubject(challenge);
    return file;
  }

  async open(file: string): Promise<void> {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
    await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.One, preview: false });
    this.updateContext();
  }

  async ensureSandbox(language: LanguageId): Promise<string> {
    const file = this.sandboxFile(language);
    await fsp.mkdir(path.dirname(file), { recursive: true });
    try {
      await fsp.access(file);
    } catch {
      await fsp.writeFile(file, SANDBOX_STARTERS[language], 'utf8');
    }
    await this.ensureProjectConfig(file, language);
    return file;
  }

  /** Writes a snippet (lesson code, predict-output verification) to a scratch file. */
  async writeScratch(name: string, code: string, language: LanguageId): Promise<string> {
    await fsp.mkdir(this.scratchDir, { recursive: true });
    const file = path.join(this.scratchDir, `${name.replace(/[^a-z0-9_-]/gi, '_')}${LANGUAGE_INFO[language].extension}`);
    await fsp.writeFile(file, code, 'utf8');
    return file;
  }

  /** Saves the editor buffer if the learner has unsaved changes. */
  async saveIfDirty(file: string): Promise<void> {
    const doc = vscode.workspace.textDocuments.find((d) => d.uri.fsPath.toLowerCase() === file.toLowerCase());
    if (doc?.isDirty) await doc.save();
  }

  /** Maps a file path back to "<pack>:<local>" if it is a mission file. */
  challengeIdForFile(file: string): string | undefined {
    const rel = path.relative(this.root, file);
    if (rel.startsWith('..') || path.isAbsolute(rel)) return undefined;
    const parts = rel.split(path.sep);
    if (parts.length !== 3 || parts[0] === 'sandbox' || parts[0] === '.scratch' || PROJECT_FILES.has(parts[2] ?? '')) return undefined;
    return `${parts[0]}:${parts[1]}`;
  }

  isSandboxFile(file: string): boolean {
    return LANGUAGES.some((l) => path.resolve(file).toLowerCase() === path.resolve(this.sandboxFile(l)).toLowerCase());
  }

  activeChallengeId(): string | undefined {
    const editor = vscode.window.activeTextEditor;
    return editor ? this.challengeIdForFile(editor.document.uri.fsPath) : undefined;
  }

  updateContext(): void {
    const editor = vscode.window.activeTextEditor;
    const isChallenge = !!editor && !!this.challengeIdForFile(editor.document.uri.fsPath);
    void vscode.commands.executeCommand('setContext', CONTEXT_IS_CHALLENGE_FILE, isChallenge);
  }

  showDiagnostics(file: string, evaluation: Evaluation): void {
    const uri = vscode.Uri.file(file);
    if (!evaluation.errorLine || !evaluation.errorMessage) {
      this.diagnostics.delete(uri);
      return;
    }
    const line = Math.max(0, evaluation.errorLine - 1);
    const column = evaluation.syntax?.column ? Math.max(0, evaluation.syntax.column - 1) : 0;
    const range = new vscode.Range(line, column, line, Number.MAX_SAFE_INTEGER);
    const diagnostic = new vscode.Diagnostic(range, evaluation.errorMessage, vscode.DiagnosticSeverity.Error);
    diagnostic.source = 'CODE//ASCEND';
    this.diagnostics.set(uri, [diagnostic]);
  }

  clearDiagnostics(file: string): void {
    this.diagnostics.delete(vscode.Uri.file(file));
  }

  async deleteAll(): Promise<void> {
    this.diagnostics.clear();
    await fsp.rm(this.root, { recursive: true, force: true });
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
