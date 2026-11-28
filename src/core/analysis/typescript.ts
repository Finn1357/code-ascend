/**
 * TypeScript support for missions: strict type checking with the real compiler, and position-preserving
 * type erasure (ts-blank-space) so the Node harness can run the code with unchanged line numbers.
 * Quality rules run on the erased JavaScript (same ESTree rules as JavaScript) plus `no-any` on the TS AST.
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
import { TS_ENV_DECLARATIONS, TS_ENV_FILE } from './tsEnv';

export const SOLUTION_FILE = 'solution.ts';

export const COMPILER_OPTIONS: ts.CompilerOptions = {
  strict: true,
  target: ts.ScriptTarget.ES2022,
  lib: ['lib.es2022.d.ts'],
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  types: [],
  noEmit: true,
  skipLibCheck: true,
};

export interface TsStaticReport {
  syntax?: HarnessSyntax;
  /** the erased JavaScript (same line/column positions as the source); absent on syntax errors */
  js?: string;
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
}

/** The parts of this module the extension host uses (loaded lazily from dist/ts/ts-tools.js). */
export interface TsTools {
  analyzeTypeScript(source: string, quality: QualityRule[], bonus: { id: string; rule: QualityRule }[]): TsStaticReport;
  eraseTypeScript(source: string): { js: string } | { syntax: HarnessSyntax };
  typescriptVersion: string;
}

// ------------------------------------------------------------------ compiler host with a lib cache

const libCache = new Map<string, ts.SourceFile>();
let envFile: ts.SourceFile | undefined;
let defaultHost: ts.CompilerHost | undefined;

function createProgram(source: string): { program: ts.Program; file: ts.SourceFile } {
  defaultHost ??= ts.createCompilerHost(COMPILER_OPTIONS, true);
  const base = defaultHost;
  const file = ts.createSourceFile(SOLUTION_FILE, source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  envFile ??= ts.createSourceFile(TS_ENV_FILE, TS_ENV_DECLARATIONS, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  const host: ts.CompilerHost = {
    ...base,
    getSourceFile(fileName, languageVersion, onError, shouldCreate) {
      if (fileName === SOLUTION_FILE) return file;
      if (fileName === TS_ENV_FILE) return envFile;
      const cached = libCache.get(fileName);
      if (cached) return cached;
      const created = base.getSourceFile(fileName, languageVersion, onError, shouldCreate);
      if (created) libCache.set(fileName, created);
      return created;
    },
    fileExists: (fileName) => fileName === SOLUTION_FILE || fileName === TS_ENV_FILE || base.fileExists(fileName),
    readFile: (fileName) => (fileName === SOLUTION_FILE ? source : fileName === TS_ENV_FILE ? TS_ENV_DECLARATIONS : base.readFile(fileName)),
    writeFile: () => undefined,
  };
  const program = ts.createProgram({ rootNames: [SOLUTION_FILE, TS_ENV_FILE], options: COMPILER_OPTIONS, host });
  return { program, file };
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
  [ts.SyntaxKind.ModuleDeclaration]: '`namespace` generates code at runtime. Use plain objects or separate functions instead.',
  [ts.SyntaxKind.Parameter]: 'Constructor parameter properties (`constructor(private x: T)`) generate code. Declare the field and assign it in the constructor instead.',
  [ts.SyntaxKind.ImportEqualsDeclaration]: '`import x = require(…)` is not used in mission files.',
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

export function typeCheck(source: string): { file: ts.SourceFile; errors: TypeErrorInfo[]; syntax?: HarnessSyntax } {
  const { program, file } = createProgram(source);
  const syntactic = program.getSyntacticDiagnostics(file);
  const first = syntactic[0];
  if (first) {
    const pos = position(file, first.start);
    return {
      file,
      errors: [],
      syntax: { type: 'SyntaxError', message: `TS${first.code}: ${ts.flattenDiagnosticMessageText(first.messageText, ' ')}`, ...pos, text: lineText(source, pos.line) },
    };
  }
  const errors = [...program.getSemanticDiagnostics(file), ...program.getGlobalDiagnostics(), ...program.getOptionsDiagnostics()]
    .filter((d) => d.category === ts.DiagnosticCategory.Error && (!d.file || d.file === file))
    .map((d) => ({ code: d.code, ...position(file, d.file ? d.start : undefined), message: ts.flattenDiagnosticMessageText(d.messageText, ' ') }));
  return { file, errors };
}

function typecheckResult(errors: TypeErrorInfo[]): HarnessRuleResult {
  const first = errors[0];
  if (!first) return { rule: 'typecheck', passed: true, line: null, message: 'No type errors (strict mode).' };
  const more = errors.length > 1 ? ` (+${errors.length - 1} more)` : '';
  const where = first.line ? `line ${first.line}: ` : '';
  return { rule: 'typecheck', passed: false, line: first.line, message: `Type error — ${where}TS${first.code}: ${first.message}${more}` };
}

function checkNoAny(file: ts.SourceFile, rule: QualityRule): HarnessRuleResult {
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
  return {
    rule: 'no-any',
    passed: !found,
    line: found ? position(file, found.getStart(file)).line : null,
    message: rule.message ?? '`any` switches the type checker off. Use a precise type or `unknown` plus narrowing.',
  };
}

/** Full static report: syntax, strict type check, erasure, quality rules and bonus objectives. */
export function analyzeTypeScript(source: string, quality: QualityRule[], bonus: { id: string; rule: QualityRule }[]): TsStaticReport {
  const checked = typeCheck(source);
  if (checked.syntax) return { syntax: checked.syntax, quality: [], bonus: [], typeErrors: [] };
  const erased = eraseTypeScript(source);
  if ('syntax' in erased) return { syntax: erased.syntax, quality: [], bonus: [], typeErrors: checked.errors };
  const jsRules = quality.filter((r) => r.rule !== 'no-any');
  const jsBonus = bonus.filter((b) => b.rule.rule !== 'no-any');
  const js = analyzeJavaScript(erased.js, jsRules, jsBonus);
  if (js.syntax) return { syntax: js.syntax, quality: [], bonus: [], typeErrors: checked.errors };
  const byRule = new Map<QualityRule, HarnessRuleResult>();
  jsRules.forEach((r, i) => byRule.set(r, js.quality[i]!));
  const qualityResults = quality.map((r) => (r.rule === 'no-any' ? checkNoAny(checked.file, r) : byRule.get(r)!));
  const jsBonusById = new Map(js.bonus.map((b) => [b.id, b]));
  const bonusResults = bonus.map((b) => (b.rule.rule === 'no-any' ? { id: b.id, ...checkNoAny(checked.file, b.rule) } : jsBonusById.get(b.id)!));
  return { js: erased.js, quality: [typecheckResult(checked.errors), ...qualityResults], bonus: bonusResults, typeErrors: checked.errors };
}

export const typescriptVersion = ts.version;

export const tools: TsTools = { analyzeTypeScript, eraseTypeScript, typescriptVersion };
