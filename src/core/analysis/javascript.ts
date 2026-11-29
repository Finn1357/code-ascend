/**
 * Static analysis of learner JavaScript: syntax check and declarative quality rules on the ESTree AST.
 * Runs in the extension host and never executes learner code (parsing only). Pure.
 * Rule semantics mirror the Python harness (runtime/python/ascend_harness.py → check_rule).
 */
import { parse } from 'acorn';
import type { QualityRule } from '../content/schema';
import type { HarnessRuleResult, HarnessSyntax } from '../execution/harnessTypes';

interface Position {
  line: number;
  column: number;
}

/** Structural ESTree node (acorn output). */
export interface EsNode {
  type: string;
  start: number;
  end: number;
  loc?: { start: Position; end: Position };
  [key: string]: unknown;
}

export type JsParseResult = { ok: true; ast: EsNode } | { ok: false; syntax: HarnessSyntax };

const MODULE_SYNTAX = /'import' and 'export' may appear only with 'sourceType: module'/;

/**
 * Parses a mission file. Plain scripts are the default; files with `import`/`export` are parsed as
 * ES modules (since 0.8.0 they run through the line-preserving CommonJS conversion in modules.ts).
 */
export function parseJavaScript(source: string): JsParseResult {
  const attempt = (sourceType: 'script' | 'module'): JsParseResult => {
    try {
      const ast = parse(source, { ecmaVersion: 'latest', sourceType, locations: true, allowHashBang: true }) as unknown as EsNode;
      return { ok: true, ast };
    } catch (err) {
      const e = err as SyntaxError & { loc?: Position; raisedAt?: number };
      const line = e.loc?.line ?? null;
      const column = e.loc ? e.loc.column + 1 : null;
      const message = String(e.message ?? err).replace(/\s*\(\d+:\d+\)$/, '');
      const text = line ? (source.split(/\r?\n/)[line - 1] ?? '') : '';
      return { ok: false, syntax: { type: 'SyntaxError', message, line, column, text } };
    }
  };
  const script = attempt('script');
  if (script.ok || !MODULE_SYNTAX.test(script.syntax.message)) return script;
  return attempt('module');
}

// ------------------------------------------------------------------ traversal

function isNode(value: unknown): value is EsNode {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string';
}

function children(node: EsNode): EsNode[] {
  const out: EsNode[] = [];
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc') continue;
    if (Array.isArray(value)) {
      for (const v of value) if (isNode(v)) out.push(v);
    } else if (isNode(value)) {
      out.push(value);
    }
  }
  return out;
}

export function walk(root: EsNode, visit: (node: EsNode) => void): void {
  const stack: EsNode[] = [root];
  while (stack.length) {
    const node = stack.pop()!;
    visit(node);
    const kids = children(node);
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]!);
  }
}

function collect(root: EsNode, predicate: (node: EsNode) => boolean): EsNode[] {
  const found: EsNode[] = [];
  walk(root, (n) => {
    if (predicate(n)) found.push(n);
  });
  return found.sort((a, b) => a.start - b.start);
}

const lineOf = (node: EsNode | undefined): number | null => node?.loc?.start.line ?? null;

const FUNCTION_TYPES = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
const BLOCK_TYPES = new Set([
  'IfStatement',
  'ForStatement',
  'ForInStatement',
  'ForOfStatement',
  'WhileStatement',
  'DoWhileStatement',
  'SwitchStatement',
  'TryStatement',
]);

function identifierName(node: unknown): string | undefined {
  return isNode(node) && node.type === 'Identifier' ? (node.name as string) : undefined;
}

function calleeName(call: EsNode): string | undefined {
  const callee = call.callee as EsNode | undefined;
  if (!callee) return undefined;
  if (callee.type === 'Identifier') return callee.name as string;
  if (callee.type === 'MemberExpression' && !callee.computed) return identifierName(callee.property);
  return undefined;
}

/** Top-level `function name() {}` or `const name = (…) => …` / `function (…) {…}`. */
function topLevelFunctionNames(program: EsNode): string[] {
  const names: string[] = [];
  for (const stmt of (program.body as EsNode[]) ?? []) {
    if (stmt.type === 'FunctionDeclaration') {
      const name = identifierName(stmt.id);
      if (name) names.push(name);
    } else if (stmt.type === 'VariableDeclaration') {
      for (const decl of (stmt.declarations as EsNode[]) ?? []) {
        const init = decl.init as EsNode | null;
        const name = identifierName(decl.id);
        if (name && init && FUNCTION_TYPES.has(init.type)) names.push(name);
      }
    }
  }
  return names;
}

interface NamedFunction {
  name: string;
  node: EsNode;
}

/** Every function with a name we can report: declarations, `const x = () => …`, object/class methods. */
function namedFunctions(program: EsNode): NamedFunction[] {
  const out: NamedFunction[] = [];
  walk(program, (node) => {
    if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression') {
      const name = identifierName(node.id);
      if (name) out.push({ name, node });
    }
    if (node.type === 'VariableDeclarator') {
      const init = node.init as EsNode | null;
      const name = identifierName(node.id);
      if (name && init && FUNCTION_TYPES.has(init.type) && !(init.type === 'FunctionExpression' && init.id)) out.push({ name, node: init });
    }
    if (node.type === 'MethodDefinition' || (node.type === 'Property' && isNode(node.value) && FUNCTION_TYPES.has((node.value as EsNode).type))) {
      const name = identifierName(node.key);
      const value = node.value as EsNode;
      if (name && !(value.type === 'FunctionExpression' && value.id)) out.push({ name, node: value });
    }
  });
  return out.sort((a, b) => a.node.start - b.node.start);
}

const TRIVIAL_LINE = /^[\s{}()[\];,]*$/;

function significantLines(lines: string[], node: EsNode): number {
  const start = node.loc?.start.line ?? 1;
  const end = node.loc?.end.line ?? start;
  let count = 0;
  let inBlockComment = false;
  for (const raw of lines.slice(start - 1, end)) {
    const line = raw.trim();
    if (inBlockComment) {
      if (line.includes('*/')) inBlockComment = false;
      continue;
    }
    if (line.startsWith('/*')) {
      if (!line.includes('*/')) inBlockComment = true;
      continue;
    }
    if (!line || line.startsWith('//') || TRIVIAL_LINE.test(line)) continue;
    count++;
  }
  return count;
}

/** Deepest block nesting. Functions reset the depth; `else if` stays on the level of its `if`. */
function maxNesting(root: EsNode): { depth: number; line: number | null } {
  let best = { depth: 0, line: null as number | null };
  const visit = (node: EsNode, depth: number) => {
    let childDepth = depth;
    if (FUNCTION_TYPES.has(node.type) && node !== root) childDepth = 0;
    else if (BLOCK_TYPES.has(node.type)) childDepth = depth + 1;
    if (childDepth > best.depth) best = { depth: childDepth, line: lineOf(node) };
    for (const child of children(node)) {
      // `else if` is a chain, not a deeper level: the inner `if` starts at the depth of the outer one.
      const isElseIf = node.type === 'IfStatement' && child === node.alternate && child.type === 'IfStatement';
      visit(child, isElseIf ? depth : childDepth);
    }
  };
  visit(root, 0);
  return best;
}

// ------------------------------------------------------------------ rules

/** Names a module exports (`export function f`, `export const a`, `export { b as c }`, `export default` → "default"). */
export function exportedNames(program: EsNode): string[] {
  const names: string[] = [];
  for (const stmt of (program.body as EsNode[] | undefined) ?? []) {
    if (stmt.type === 'ExportDefaultDeclaration') names.push('default');
    if (stmt.type !== 'ExportNamedDeclaration') continue;
    const decl = stmt.declaration as EsNode | null | undefined;
    if (decl?.type === 'VariableDeclaration') {
      for (const d of decl.declarations as EsNode[]) if ((d.id as EsNode).type === 'Identifier') names.push((d.id as EsNode).name as string);
    } else if (decl && (decl.id as EsNode | undefined)?.name) {
      names.push((decl.id as EsNode).name as string);
    }
    for (const s of (stmt.specifiers as EsNode[] | undefined) ?? []) {
      const exported = s.exported as EsNode;
      names.push((exported.name as string | undefined) ?? String(exported.value));
    }
  }
  return names;
}

export function checkJsRule(program: EsNode, source: string, rule: QualityRule): HarnessRuleResult {
  let passed = true;
  let line: number | null = null;
  let message = '';
  switch (rule.rule) {
    case 'forbid-node':
    case 'require-node': {
      const found = collect(program, (n) => n.type === rule.node);
      if (rule.rule === 'forbid-node') {
        passed = found.length === 0;
        line = lineOf(found[0]);
        message = `\`${rule.node}\` is not allowed here.`;
      } else {
        passed = found.length > 0;
        message = `Expected your solution to use \`${rule.node}\`.`;
      }
      break;
    }
    case 'forbid-call':
    case 'require-call': {
      const found = collect(program, (n) => (n.type === 'CallExpression' || n.type === 'NewExpression') && calleeName(n) === rule.name);
      if (rule.rule === 'forbid-call') {
        passed = found.length === 0;
        line = lineOf(found[0]);
        message = `Calling \`${rule.name}()\` is not allowed here.`;
      } else {
        passed = found.length > 0;
        message = `Expected your solution to call \`${rule.name}()\`.`;
      }
      break;
    }
    case 'require-function':
      passed = topLevelFunctionNames(program).includes(rule.name);
      message = `Expected a top-level function \`${rule.name}\`.`;
      break;
    case 'require-export':
      passed = exportedNames(program).includes(rule.name);
      message = `Export \`${rule.name}\` (e.g. \`export function ${rule.name}(…)\`) so the project also works outside CODE//ASCEND.`;
      break;
    case 'max-function-lines': {
      const lines = source.split(/\r?\n/);
      message = `Functions stay within ${rule.max} lines.`;
      for (const fn of namedFunctions(program)) {
        if (rule.function && fn.name !== rule.function) continue;
        const size = significantLines(lines, fn.node);
        if (size > rule.max) {
          passed = false;
          line = lineOf(fn.node);
          message = `\`${fn.name}\` has ${size} lines of code (limit ${rule.max}). Extract helpers or simplify.`;
          break;
        }
      }
      break;
    }
    case 'max-nesting': {
      const { depth, line: deepest } = maxNesting(program);
      passed = depth <= rule.max;
      line = passed ? null : deepest;
      message = `Nesting depth is ${depth} (limit ${rule.max}). Flatten with early returns or helper functions.`;
      break;
    }
    case 'no-var': {
      const found = collect(program, (n) => n.type === 'VariableDeclaration' && n.kind === 'var');
      passed = found.length === 0;
      line = lineOf(found[0]);
      message = '`var` is function-scoped and leaks out of blocks. Use `const` (or `let` if you reassign).';
      break;
    }
    case 'strict-equality': {
      const found = collect(program, (n) => n.type === 'BinaryExpression' && (n.operator === '==' || n.operator === '!='));
      passed = found.length === 0;
      line = lineOf(found[0]);
      message = '`==` / `!=` convert types before comparing. Use `===` / `!==`.';
      break;
    }
    case 'no-empty-catch': {
      const found = collect(program, (n) => n.type === 'CatchClause' && isNode(n.body) && ((n.body as EsNode).body as unknown[]).length === 0);
      passed = found.length === 0;
      line = lineOf(found[0]);
      message = 'An empty `catch {}` silently swallows errors. Handle, log or rethrow them.';
      break;
    }
    case 'no-bare-except':
      passed = false;
      message = 'Rule "no-bare-except" only exists for Python.';
      break;
    case 'no-any':
      passed = false;
      message = 'Rule "no-any" only exists for TypeScript.';
      break;
  }
  return { rule: rule.rule, passed, line, message: rule.message ?? message };
}

export interface JsStaticReport {
  syntax?: HarnessSyntax;
  quality: HarnessRuleResult[];
  bonus: (HarnessRuleResult & { id: string })[];
}

/** Syntax check + quality rules + bonus objectives in one pass. */
export function analyzeJavaScript(source: string, quality: QualityRule[], bonus: { id: string; rule: QualityRule }[]): JsStaticReport {
  const parsed = parseJavaScript(source);
  if (!parsed.ok) return { syntax: parsed.syntax, quality: [], bonus: [] };
  return {
    quality: quality.map((rule) => checkJsRule(parsed.ast, source, rule)),
    bonus: bonus.map((b) => ({ id: b.id, ...checkJsRule(parsed.ast, source, b.rule) })),
  };
}
