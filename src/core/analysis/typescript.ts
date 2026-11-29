/**
 * TypeScript support for missions: strict type checking with the real compiler, and position-preserving
 * type erasure (ts-blank-space) so the Node harness can run the code with unchanged line numbers.
 * Quality rules run on the erased JavaScript (same ESTree rules as JavaScript) plus `no-any` on the TS AST.
 *
 * Since 0.8.0 (ADR 0011) a mission can be a small *project*: several .ts files that import each other.
 * They are type-checked together in one in-memory program (real module resolution between the files),
 * then erased one by one; the executor converts module syntax to CommonJS line-preservingly.
 *
 * This module pulls in the TypeScript compiler (~9 MB). The extension host therefore never imports it
 * statically: the build emits it as a separate bundle (dist/ts/ts-tools.js) that is loaded on first use.
 * Learner code is only parsed and type-checked here, never executed.
 */
import ts from 'typescript';
import tsBlankSpace from 'ts-blank-space';
import type { QualityRule } from '../content/schema';
import type { HarnessRuleResult, HarnessSyntax } from '../execution/harnessTypes';
import { analyzeJavaScript } from './javascript';
import { TS_ENV_DECLARATIONS, TS_ENV_FILE, TS_TEST_DECLARATIONS, TS_TEST_ENV_FILE } from './tsEnv';

export const SOLUTION_FILE = 'solution.ts';
/** Virtual folder of the in-memory program; relative imports resolve inside it. */
const MISSION_DIR = '/mission/';

export const COMPILER_OPTIONS: ts.CompilerOptions = {
  strict: true,
  target: ts.ScriptTarget.ES2022,
  lib: ['lib.es2022.d.ts'],
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  allowImportingTsExtensions: true,
  // Same rules as Node's native type stripping, so exported projects run unchanged (ADR 0011).
  verbatimModuleSyntax: true,
  erasableSyntaxOnly: true,
  types: [],
  noEmit: true,
  skipLibCheck: true,
};

export interface TsFile {
  name: string;
  text: string;
}

export interface TsStaticReport {
  syntax?: HarnessSyntax;
  /** file the syntax error belongs to (project mode) */
  syntaxFile?: string;
  /** the erased JavaScript of the main file (same line/column positions as the source); absent on syntax errors */
  js?: string;
  /** project mode: erased JavaScript of every file, keyed by the .ts file name */
  erased?: Record<string, string>;
  /** typecheck result first, then the content's quality rules */
  quality: HarnessRuleResult[];
  bonus: (HarnessRuleResult & { id: string })[];
  typeErrors: TypeErrorInfo[];
}

export interface TypeErrorInfo {
  code: number;
  line: number | null;
  column: number | null;
  message: string;
  /** file name (project mode); absent for the main file of a single-file check */
  file?: string;
}

export interface ProjectOptions {
  /** add the test-writing globals (`test`, `assert`) */
  testing?: boolean;
}

/** The parts of this module the extension host uses (loaded lazily from dist/ts/ts-tools.js). */
export interface TsTools {
  analyzeTypeScript(source: string, quality: QualityRule[], bonus: { id: string; rule: QualityRule }[]): TsStaticReport;
  analyzeTypeScriptProject(main: TsFile, others: TsFile[], quality: QualityRule[], bonus: { id: string; rule: QualityRule }[], options?: ProjectOptions): TsStaticReport;
  eraseTypeScript(source: string): { js: string } | { syntax: HarnessSyntax };
  typescriptVersion: string;
}

// ------------------------------------------------------------------ compiler host with a lib cache

const libCache = new Map<string, ts.SourceFile>();
let defaultHost: ts.CompilerHost | undefined;

function createProgram(files: TsFile[], options: ProjectOptions): { program: ts.Program; sources: Map<string, ts.SourceFile> } {
  defaultHost ??= ts.createCompilerHost(COMPILER_OPTIONS, true);
  const base = defaultHost;
  const all: TsFile[] = [...files, { name: TS_ENV_FILE, text: TS_ENV_DECLARATIONS }, ...(options.testing ? [{ name: TS_TEST_ENV_FILE, text: TS_TEST_DECLARATIONS }] : [])];
  const virtual = new Map(all.map((f) => [MISSION_DIR + f.name, f.text]));
  const sources = new Map<string, ts.SourceFile>();
  for (const f of all) sources.set(MISSION_DIR + f.name, ts.createSourceFile(MISSION_DIR + f.name, f.text, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS));
  const host: ts.CompilerHost = {
    ...base,
    getSourceFile(fileName, languageVersion, onError, shouldCreate) {
      const own = sources.get(fileName);
      if (own) return own;
      const cached = libCache.get(fileName);
      if (cached) return cached;
      const created = base.getSourceFile(fileName, languageVersion, onError, shouldCreate);
      if (created) libCache.set(fileName, created);
      return created;
    },
    fileExists: (fileName) => virtual.has(fileName) || (!fileName.startsWith(MISSION_DIR) && base.fileExists(fileName)),
    readFile: (fileName) => virtual.get(fileName) ?? (fileName.startsWith(MISSION_DIR) ? undefined : base.readFile(fileName)),
    directoryExists: (dir) => dir === MISSION_DIR.slice(0, -1) || dir === MISSION_DIR || (!dir.startsWith(MISSION_DIR) && (base.directoryExists?.(dir) ?? true)),
    getCurrentDirectory: () => MISSION_DIR,
    writeFile: () => undefined,
  };
  const program = ts.createProgram({ rootNames: [...sources.keys()], options: COMPILER_OPTIONS, host });
  const learnerSources = new Map(files.map((f) => [f.name, sources.get(MISSION_DIR + f.name)!]));
  return { program, sources: learnerSources };
}

function position(file: ts.SourceFile, start: number | undefined): { line: number | null; column: number | null } {
  if (start === undefined) return { line: null, column: null };
  const lc = file.getLineAndCharacterOfPosition(start);
  return { line: lc.line + 1, column: lc.character + 1 };
}

function lineText(source: string, line: number | null): string {
  return line ? (source.split(/\r?\n/)[line - 1] ?? '') : '';
}

// ------------------------------------------------------------------ erasure

const NON_ERASABLE: Partial<Record<ts.SyntaxKind, string>> = {
  [ts.SyntaxKind.EnumDeclaration]: '`enum` generates code at runtime. Use a union of string literals instead, e.g. `type Status = \'on\' | \'off\'`.',
  [ts.SyntaxKind.ModuleDeclaration]: '`namespace` generates code at runtime. Use plain objects or separate modules instead.',
  [ts.SyntaxKind.Parameter]: 'Constructor parameter properties (`constructor(private x: T)`) generate code. Declare the field and assign it in the constructor instead.',
  [ts.SyntaxKind.ImportEqualsDeclaration]: '`import x = require(…)` is not used in mission files — use `import { x } from \'./file\'`.',
};

/** Removes types while keeping every character position. Non-erasable syntax is reported as a syntax error. */
export function eraseTypeScript(source: string): { js: string } | { syntax: HarnessSyntax } {
  const file = ts.createSourceFile(SOLUTION_FILE, source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  const parseErrors = (file as unknown as { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics ?? [];
  const firstParse = parseErrors[0];
  if (firstParse) {
    const pos = position(file, firstParse.start);
    return { syntax: { type: 'SyntaxError', message: `TS${firstParse.code}: ${ts.flattenDiagnosticMessageText(firstParse.messageText, ' ')}`, ...pos, text: lineText(source, pos.line) } };
  }
  let unsupported: ts.Node | undefined;
  const js = tsBlankSpace(source, (node) => {
    unsupported ??= node;
  });
  if (unsupported) {
    const pos = position(file, unsupported.getStart(file));
    const message = NON_ERASABLE[unsupported.kind] ?? 'This TypeScript feature generates code at runtime and is not supported in missions (they use erasable syntax only).';
    return { syntax: { type: 'UnsupportedSyntax', message, ...pos, text: lineText(source, pos.line) } };
  }
  return { js };
}

// ------------------------------------------------------------------ type checking and rules

interface ProjectCheck {
  sources: Map<string, ts.SourceFile>;
  errors: TypeErrorInfo[];
  syntax?: HarnessSyntax;
  syntaxFile?: string;
}

/** Strict type check of several mission files in one program (cross-file imports are checked too). */
export function typeCheckFiles(files: TsFile[], options: ProjectOptions = {}): ProjectCheck {
  const { program, sources } = createProgram(files, options);
  for (const f of files) {
    const sf = sources.get(f.name)!;
    const first = program.getSyntacticDiagnostics(sf)[0];
    if (first) {
      const pos = position(sf, first.start);
      return {
        sources,
        errors: [],
        syntaxFile: f.name,
        syntax: { type: 'SyntaxError', message: `TS${first.code}: ${ts.flattenDiagnosticMessageText(first.messageText, ' ')}`, ...pos, text: lineText(f.text, pos.line) },
      };
    }
  }
  const byFile = new Map([...sources.entries()].map(([name, sf]) => [sf, name]));
  const errors: TypeErrorInfo[] = [];
  for (const f of files) {
    for (const d of program.getSemanticDiagnostics(sources.get(f.name)!)) {
      if (d.category !== ts.DiagnosticCategory.Error || !d.file) continue;
      errors.push({ code: d.code, ...position(d.file, d.start), message: ts.flattenDiagnosticMessageText(d.messageText, ' '), file: byFile.get(d.file) ?? f.name });
    }
  }
  for (const d of [...program.getGlobalDiagnostics(), ...program.getOptionsDiagnostics()]) {
    if (d.category === ts.DiagnosticCategory.Error) errors.push({ code: d.code, line: null, column: null, message: ts.flattenDiagnosticMessageText(d.messageText, ' ') });
  }
  return { sources, errors };
}

/** Single-file check (kept for the content tests and single-file missions). */
export function typeCheck(source: string): { file: ts.SourceFile; errors: TypeErrorInfo[]; syntax?: HarnessSyntax } {
  const check = typeCheckFiles([{ name: SOLUTION_FILE, text: source }]);
  const file = check.sources.get(SOLUTION_FILE)!;
  const errors = check.errors.map(({ file: _f, ...e }) => e);
  return check.syntax ? { file, errors: [], syntax: check.syntax } : { file, errors };
}

function typecheckResult(errors: TypeErrorInfo[], mainName: string): HarnessRuleResult {
  const first = errors[0];
  if (!first) return { rule: 'typecheck', passed: true, line: null, message: 'No type errors (strict mode).' };
  const more = errors.length > 1 ? ` (+${errors.length - 1} more)` : '';
  const inOther = first.file && first.file !== mainName;
  const where = first.line ? `${inOther ? `${first.file} ` : ''}line ${first.line}: ` : '';
  // `line` drives the editor diagnostic of the main file, so it is only set for errors in that file
  return { rule: 'typecheck', passed: false, line: inOther ? null : first.line, message: `Type error — ${where}TS${first.code}: ${first.message}${more}` };
}

function findAny(file: ts.SourceFile): ts.Node | undefined {
  let found: ts.Node | undefined;
  const visit = (node: ts.Node): void => {
    if (found) return;
    if (node.kind === ts.SyntaxKind.AnyKeyword) {
      found = node;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

function checkNoAny(files: { name: string; sf: ts.SourceFile }[], mainName: string, rule: QualityRule): HarnessRuleResult {
  for (const f of files) {
    const found = findAny(f.sf);
    if (found) {
      const line = position(f.sf, found.getStart(f.sf)).line;
      const where = f.name === mainName ? '' : ` (${f.name} line ${line})`;
      return {
        rule: 'no-any',
        passed: false,
        line: f.name === mainName ? line : null,
        message: `${rule.message ?? '`any` switches the type checker off. Use a precise type or `unknown` plus narrowing.'}${where}`,
      };
    }
  }
  return { rule: 'no-any', passed: true, line: null, message: rule.message ?? '`any` switches the type checker off. Use a precise type or `unknown` plus narrowing.' };
}

/**
 * Full static report for a mission project: syntax, strict type check across all files, erasure of
 * every file, quality rules on the main file (JS rules) and on all files (`no-any`), bonus objectives.
 * `others` are the further learner files; in test-writing mode the code under test is passed here too.
 */
export function analyzeTypeScriptProject(
  main: TsFile,
  others: TsFile[],
  quality: QualityRule[],
  bonus: { id: string; rule: QualityRule }[],
  options: ProjectOptions = {},
): TsStaticReport {
  const files = [main, ...others];
  const checked = typeCheckFiles(files, options);
  if (checked.syntax) return { syntax: checked.syntax, syntaxFile: checked.syntaxFile ?? main.name, quality: [], bonus: [], typeErrors: [] };
  const erased: Record<string, string> = {};
  for (const f of files) {
    const e = eraseTypeScript(f.text);
    if ('syntax' in e) return { syntax: e.syntax, syntaxFile: f.name, quality: [], bonus: [], typeErrors: checked.errors };
    erased[f.name] = e.js;
  }
  const mainJs = erased[main.name]!;
  const jsRules = quality.filter((r) => r.rule !== 'no-any');
  const jsBonus = bonus.filter((b) => b.rule.rule !== 'no-any');
  const js = analyzeJavaScript(mainJs, jsRules, jsBonus);
  if (js.syntax) return { syntax: js.syntax, syntaxFile: main.name, quality: [], bonus: [], typeErrors: checked.errors };
  const tsFiles = files.map((f) => ({ name: f.name, sf: checked.sources.get(f.name)! }));
  const byRule = new Map<QualityRule, HarnessRuleResult>();
  jsRules.forEach((r, i) => byRule.set(r, js.quality[i]!));
  const qualityResults = quality.map((r) => (r.rule === 'no-any' ? checkNoAny(tsFiles, main.name, r) : byRule.get(r)!));
  const jsBonusById = new Map(js.bonus.map((b) => [b.id, b]));
  const bonusResults = bonus.map((b) => (b.rule.rule === 'no-any' ? { id: b.id, ...checkNoAny(tsFiles, main.name, b.rule) } : jsBonusById.get(b.id)!));
  return {
    js: mainJs,
    erased,
    quality: [typecheckResult(checked.errors, main.name), ...qualityResults],
    bonus: bonusResults,
    typeErrors: checked.errors,
  };
}

/** Single-file report (one mission file, no imports). */
export function analyzeTypeScript(source: string, quality: QualityRule[], bonus: { id: string; rule: QualityRule }[]): TsStaticReport {
  const report = analyzeTypeScriptProject({ name: SOLUTION_FILE, text: source }, [], quality, bonus);
  return { ...report, typeErrors: report.typeErrors.map(({ file: _f, ...e }) => e) };
}

export const typescriptVersion = ts.version;

export const tools: TsTools = { analyzeTypeScript, analyzeTypeScriptProject, eraseTypeScript, typescriptVersion };
