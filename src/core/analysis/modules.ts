/**
 * ES modules in mission files (milestone 2.6 part 2, ADR 0011).
 *
 * The harness runs learner code as scripts inside a `node:vm` context, where `import`/`export` are
 * syntax errors. Instead of switching the harness to experimental vm modules, mission files that use
 * module syntax are rewritten to CommonJS **line-preservingly**: every `import`/`export` statement is
 * replaced on the same lines (padded with the same number of newlines), and named exports are
 * assigned on one extra line at the very end. Error lines in stack traces therefore still point at
 * the learner's source. Sibling files are then loaded by the harness's mission-folder `require`.
 *
 * Supported: named / default / namespace imports, side-effect imports, `export` declarations,
 * `export { a as b }`, `export default …`, re-exports (`export { a } from`, `export * from`).
 * Not supported (reported as syntax errors with a hint): `import.meta`, dynamic `import()`,
 * top-level `await`.
 */
import { parse } from 'acorn';
import type { HarnessSyntax } from '../execution/harnessTypes';

interface Node {
  type: string;
  start: number;
  end: number;
  loc?: { start: { line: number; column: number } };
  [key: string]: unknown;
}

export type ConversionResult = { ok: true; code: string; isModule: boolean } | { ok: false; syntax: HarnessSyntax };

/** Cheap pre-check: files without these keywords are plain scripts and stay untouched. */
const MAYBE_MODULE = /\b(import|export)\b/;

function syntaxAt(source: string, node: Node | undefined, message: string): ConversionResult {
  const line = node?.loc?.start.line ?? null;
  return {
    ok: false,
    syntax: { type: 'SyntaxError', message, line, column: node?.loc ? node.loc.start.column + 1 : null, text: line ? (source.split(/\r?\n/)[line - 1] ?? '') : '' },
  };
}

function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string';
}

/** Finds the first node matching `pred`; does not descend into functions when `topLevelOnly`. */
function find(node: Node, pred: (n: Node) => boolean, topLevelOnly = false): Node | undefined {
  if (pred(node)) return node;
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc') continue;
    const kids = Array.isArray(value) ? value : [value];
    for (const kid of kids) {
      if (!isNode(kid)) continue;
      if (topLevelOnly && /Function|Class/.test(kid.type)) continue;
      const hit = find(kid, pred, topLevelOnly);
      if (hit) return hit;
    }
  }
  return undefined;
}

function patternNames(node: Node | null | undefined, out: string[] = []): string[] {
  if (!node) return out;
  switch (node.type) {
    case 'Identifier':
      out.push(node.name as string);
      break;
    case 'ObjectPattern':
      for (const p of node.properties as Node[]) patternNames(p.type === 'RestElement' ? (p.argument as Node) : (p.value as Node), out);
      break;
    case 'ArrayPattern':
      for (const e of node.elements as (Node | null)[]) patternNames(e, out);
      break;
    case 'RestElement':
      patternNames(node.argument as Node, out);
      break;
    case 'AssignmentPattern':
      patternNames(node.left as Node, out);
      break;
  }
  return out;
}

const nameOf = (n: Node): string => (n.type === 'Identifier' ? (n.name as string) : String(n.value));
const DEFAULT_PICK = '(m) => (m && Object.prototype.hasOwnProperty.call(m, "default") ? m.default : m)';
const IDENT = /^[A-Za-z_$][\w$]*$/;
const member = (holder: string, name: string) => (IDENT.test(name) ? `${holder}.${name}` : `${holder}[${JSON.stringify(name)}]`);

// ------------------------------------------------------------------ live bindings (0.9.0)
//
// ES module imports are *live*: `import { count } from './c.js'` always reads the exporter's current
// `count`. To keep that, every reference to a named import is rewritten to a property read on the
// module object (`__ascend_m1.count`), and every export is a getter. References are found with a small
// scope analysis, so a local variable that shadows an import is left alone.

const FUNCTION = /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/;

/** Names declared directly in a list of statements (let/const/class/function — block scope). */
function lexicalNames(statements: Node[], out: Set<string>): void {
  for (const s of statements) {
    const decl = s.type === 'ExportNamedDeclaration' || s.type === 'ExportDefaultDeclaration' ? ((s.declaration as Node | null) ?? s) : s;
    if (decl.type === 'VariableDeclaration' && decl.kind !== 'var') for (const d of decl.declarations as Node[]) for (const n of patternNames(d.id as Node)) out.add(n);
    if ((decl.type === 'FunctionDeclaration' || decl.type === 'ClassDeclaration') && decl.id) out.add((decl.id as Node).name as string);
  }
}

/** `var` names of a function body (hoisted through blocks, not into nested functions). */
function varNames(node: Node, out: Set<string>): void {
  if (node.type === 'VariableDeclaration' && node.kind === 'var') for (const d of node.declarations as Node[]) for (const n of patternNames(d.id as Node)) out.add(n);
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc') continue;
    for (const kid of Array.isArray(value) ? value : [value]) if (isNode(kid) && !FUNCTION.test(kid.type)) varNames(kid, out);
  }
}

interface Replacement {
  start: number;
  end: number;
  text: string;
}

/** Rewrites every reference to an imported binding (`imports`: local name → replacement expression). */
function liveImportReferences(program: Node, imports: Map<string, string>): Replacement[] {
  const out: Replacement[] = [];
  if (imports.size === 0) return out;
  const shadowed = (scopes: Set<string>[], name: string) => scopes.some((s) => s.has(name));

  const visitPattern = (node: Node | null | undefined, scopes: Set<string>[]) => {
    // identifiers in a binding pattern are declarations; defaults and computed keys are expressions
    if (!node) return;
    if (node.type === 'AssignmentPattern') {
      visitPattern(node.left as Node, scopes);
      visit(node.right as Node, null, '', scopes);
    } else if (node.type === 'ObjectPattern') {
      for (const p of node.properties as Node[]) {
        if (p.type === 'RestElement') visitPattern(p.argument as Node, scopes);
        else {
          if (p.computed) visit(p.key as Node, p, 'key', scopes);
          visitPattern(p.value as Node, scopes);
        }
      }
    } else if (node.type === 'ArrayPattern') {
      for (const e of node.elements as (Node | null)[]) visitPattern(e, scopes);
    } else if (node.type === 'RestElement') visitPattern(node.argument as Node, scopes);
    else if (node.type !== 'Identifier') visit(node, null, '', scopes); // member targets in assignments
  };

  const visitFunction = (fn: Node, scopes: Set<string>[]) => {
    const own = new Set<string>();
    if (fn.type === 'FunctionExpression' && fn.id) own.add((fn.id as Node).name as string);
    for (const p of fn.params as Node[]) for (const n of patternNames(p)) own.add(n);
    const body = fn.body as Node;
    if (body.type === 'BlockStatement') {
      varNames(body, own);
      lexicalNames(body.body as Node[], own);
    }
    const inner = [...scopes, own];
    for (const p of fn.params as Node[]) visitPattern(p, inner);
    if (body.type === 'BlockStatement') for (const s of body.body as Node[]) visit(s, body, 'body', inner);
    else visit(body, fn, 'body', inner);
  };

  function visit(node: Node, parent: Node | null, key: string, scopes: Set<string>[]): void {
    switch (node.type) {
      case 'ImportDeclaration':
      case 'ExportAllDeclaration':
        return;
      case 'ExportNamedDeclaration':
      case 'ExportDefaultDeclaration':
        // export lists are replaced as a whole (their names go into the getters); only declarations hold references
        if (node.declaration) visit(node.declaration as Node, node, 'declaration', scopes);
        return;
      case 'Identifier': {
        const name = node.name as string;
        if (!imports.has(name) || shadowed(scopes, name)) return;
        if (parent && !parent.computed && ((parent.type === 'MemberExpression' && key === 'property') || (/^(Property|MethodDefinition|PropertyDefinition)$/.test(parent.type) && key === 'key'))) return;
        if (parent && /^(LabeledStatement|BreakStatement|ContinueStatement)$/.test(parent.type)) return;
        out.push({ start: node.start, end: node.end, text: imports.get(name)! });
        return;
      }
      case 'Property':
        if (node.shorthand && parent?.type === 'ObjectExpression') {
          const value = node.value as Node;
          if (value.type === 'Identifier' && imports.has(value.name as string) && !shadowed(scopes, value.name as string)) {
            out.push({ start: node.start, end: node.end, text: `${value.name as string}: ${imports.get(value.name as string)!}` });
            return;
          }
        }
        break;
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ArrowFunctionExpression':
        return visitFunction(node, scopes);
      case 'ClassDeclaration':
      case 'ClassExpression': {
        const own = new Set<string>(node.id ? [(node.id as Node).name as string] : []);
        if (node.superClass) visit(node.superClass as Node, node, 'superClass', scopes);
        visit(node.body as Node, node, 'body', [...scopes, own]);
        return;
      }
      case 'VariableDeclarator':
        visitPattern(node.id as Node, scopes);
        if (node.init) visit(node.init as Node, node, 'init', scopes);
        return;
      case 'CatchClause': {
        const own = new Set(patternNames(node.param as Node | null));
        visitPattern(node.param as Node | null, [...scopes, own]);
        visit(node.body as Node, node, 'body', [...scopes, own]);
        return;
      }
      case 'BlockStatement': {
        const own = new Set<string>();
        lexicalNames(node.body as Node[], own);
        for (const s of node.body as Node[]) visit(s, node, 'body', [...scopes, own]);
        return;
      }
      case 'SwitchStatement': {
        visit(node.discriminant as Node, node, 'discriminant', scopes);
        const own = new Set<string>();
        for (const c of node.cases as Node[]) lexicalNames(c.consequent as Node[], own);
        for (const c of node.cases as Node[]) visit(c, node, 'cases', [...scopes, own]);
        return;
      }
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement': {
        const own = new Set<string>();
        const head = (node.init ?? node.left) as Node | null;
        if (head?.type === 'VariableDeclaration' && head.kind !== 'var') for (const d of head.declarations as Node[]) for (const n of patternNames(d.id as Node)) own.add(n);
        const inner = [...scopes, own];
        for (const k of ['init', 'left', 'test', 'update', 'right', 'body']) {
          const kid = node[k] as Node | null | undefined;
          if (!isNode(kid)) continue;
          if (k === 'left' && kid.type !== 'VariableDeclaration') visitPattern(kid, inner);
          else visit(kid, node, k, inner);
        }
        return;
      }
      case 'AssignmentExpression':
        if ((node.left as Node).type !== 'Identifier' && (node.left as Node).type !== 'MemberExpression') visitPattern(node.left as Node, scopes);
        else visit(node.left as Node, node, 'left', scopes);
        visit(node.right as Node, node, 'right', scopes);
        return;
    }
    for (const [k, value] of Object.entries(node)) {
      if (k === 'loc') continue;
      for (const kid of Array.isArray(value) ? value : [value]) if (isNode(kid)) visit(kid, node, k, scopes);
    }
  }

  for (const s of program.body as Node[]) visit(s, program, 'body', []);
  return out;
}

/** Rewrites ES module syntax to CommonJS without moving any line. Scripts are returned unchanged. */
export function toCommonJs(source: string, options: { mapSpecifier?: (specifier: string) => string } = {}): ConversionResult {
  const mapSpec = options.mapSpecifier ?? ((s: string) => s);
  if (!MAYBE_MODULE.test(source)) return { ok: true, code: source, isModule: false };
  let program: Node;
  try {
    program = parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true }) as unknown as Node;
  } catch (err) {
    const e = err as SyntaxError & { loc?: { line: number; column: number } };
    const line = e.loc?.line ?? null;
    return {
      ok: false,
      syntax: { type: 'SyntaxError', message: String(e.message).replace(/\s*\(\d+:\d+\)$/, ''), line, column: e.loc ? e.loc.column + 1 : null, text: line ? (source.split(/\r?\n/)[line - 1] ?? '') : '' },
    };
  }
  const body = program.body as Node[];
  const isModule = body.some((s) => /^(Import|Export)/.test(s.type));
  const meta = find(program, (n) => n.type === 'MetaProperty');
  if (meta) return syntaxAt(source, meta, '`import.meta` is not available in mission files.');
  const dynamic = find(program, (n) => n.type === 'ImportExpression');
  if (dynamic) return syntaxAt(source, dynamic, 'Dynamic `import()` is not available in mission files — use a static `import` at the top of the file.');
  if (!isModule) return { ok: true, code: source, isModule: false };
  const topAwait = find(program, (n) => n.type === 'AwaitExpression' || (n.type === 'ForOfStatement' && n.await === true), true);
  if (topAwait) return syntaxAt(source, topAwait, 'Top-level `await` is not supported in mission files — put the code into an `async function` and call it.');

  const edits: Replacement[] = [];
  const trailer: string[] = [];
  const replace = (start: number, end: number, text: string) => edits.push({ start, end, text });

  // Pass 1: one module object per import declaration; named imports become live property reads.
  const holders = new Map<Node, string>();
  const imports = new Map<string, string>();
  let tmp = 0;
  for (const s of body) {
    if (s.type !== 'ImportDeclaration' || (s.specifiers as Node[]).length === 0) continue;
    const holder = `__ascend_m${++tmp}`;
    holders.set(s, holder);
    for (const x of s.specifiers as Node[]) {
      if (x.type === 'ImportSpecifier') imports.set((x.local as Node).name as string, member(holder, nameOf(x.imported as Node)));
    }
  }
  const getter = (exported: string, expr: string) =>
    `Object.defineProperty(module.exports, ${JSON.stringify(exported)}, { enumerable: true, configurable: true, get: () => ${expr} });`;
  const local = (name: string) => imports.get(name) ?? name;

  // Pass 2: replace the statements (same lines), exports become getters on one trailing line.
  for (const s of body) {
    if (s.type === 'ImportDeclaration') {
      const spec = JSON.stringify(mapSpec(String((s.source as Node).value)));
      const holder = holders.get(s);
      if (!holder) {
        replace(s.start, s.end, `require(${spec});`);
        continue;
      }
      const specifiers = s.specifiers as Node[];
      const parts = [`const ${holder} = require(${spec});`];
      const ns = specifiers.find((x) => x.type === 'ImportNamespaceSpecifier');
      const def = specifiers.find((x) => x.type === 'ImportDefaultSpecifier');
      const named = specifiers.filter((x) => x.type === 'ImportSpecifier');
      // Like Node's linker: importing a name the other ES module does not export is an error at the import.
      const wanted = [...(def ? ['default'] : []), ...named.map((x) => nameOf(x.imported as Node))];
      if (wanted.length) {
        const written = JSON.stringify(String((s.source as Node).value));
        parts.push(
          `((m, names) => { const e = m && m.__ascend_exports; if (e) for (const n of names) if (!e.includes(n)) throw new SyntaxError("The requested module '" + ${written} + "' does not provide an export named '" + n + "'"); })(${holder}, ${JSON.stringify(wanted)});`,
        );
      }
      if (ns) parts.push(`const ${(ns.local as Node).name as string} = ${holder};`);
      if (def) parts.push(`const ${(def.local as Node).name as string} = (${DEFAULT_PICK})(${holder});`);
      if (named.length) {
        // a snapshot binding as well, so test expressions in the harness can still use the imported names
        const fields = named.map((x) => {
          const imported = nameOf(x.imported as Node);
          const name = (x.local as Node).name as string;
          return imported === name ? name : `${JSON.stringify(imported)}: ${name}`;
        });
        parts.push(`const { ${fields.join(', ')} } = ${holder};`);
      }
      replace(s.start, s.end, parts.join(' '));
    } else if (s.type === 'ExportNamedDeclaration') {
      const decl = s.declaration as Node | null;
      if (decl) {
        replace(s.start, decl.start, '');
        const names =
          decl.type === 'VariableDeclaration' ? (decl.declarations as Node[]).flatMap((d) => patternNames(d.id as Node)) : [((decl.id as Node).name as string)];
        for (const n of names) trailer.push(getter(n, n));
      } else if (s.source) {
        const spec = JSON.stringify(mapSpec(String((s.source as Node).value)));
        const parts = (s.specifiers as Node[]).map((x) => getter(nameOf(x.exported as Node), `require(${spec})[${JSON.stringify(nameOf(x.local as Node))}]`));
        replace(s.start, s.end, parts.join(' '));
      } else {
        replace(s.start, s.end, '');
        for (const x of s.specifiers as Node[]) trailer.push(getter(nameOf(x.exported as Node), local(nameOf(x.local as Node))));
      }
    } else if (s.type === 'ExportDefaultDeclaration') {
      const decl = s.declaration as Node;
      const named = (decl.type === 'FunctionDeclaration' || decl.type === 'ClassDeclaration') && decl.id;
      if (named) {
        replace(s.start, decl.start, '');
        trailer.push(getter('default', (decl.id as Node).name as string));
      } else {
        // `export default <expression>` exports a value, not a binding — a plain assignment is exact
        replace(s.start, decl.start, 'module.exports.default = ');
      }
    } else if (s.type === 'ExportAllDeclaration') {
      const spec = JSON.stringify(mapSpec(String((s.source as Node).value)));
      replace(
        s.start,
        s.end,
        s.exported
          ? `module.exports[${JSON.stringify(nameOf(s.exported as Node))}] = require(${spec});`
          : `((m) => { for (const k of Object.keys(m)) if (k !== "default" && !Object.prototype.hasOwnProperty.call(module.exports, k)) Object.defineProperty(module.exports, k, { enumerable: true, configurable: true, get: () => m[k] }); })(require(${spec}));`,
      );
    }
  }
  edits.push(...liveImportReferences(program, imports));

  // Export manifest on the first line: known before the module body runs, so it also works for cycles.
  const exportedList: string[] = [];
  let starExport = false;
  for (const s of body) {
    if (s.type === 'ExportDefaultDeclaration') exportedList.push('default');
    else if (s.type === 'ExportAllDeclaration') {
      if (s.exported) exportedList.push(nameOf(s.exported as Node));
      else starExport = true;
    } else if (s.type === 'ExportNamedDeclaration') {
      const decl = s.declaration as Node | null;
      if (decl?.type === 'VariableDeclaration') exportedList.push(...(decl.declarations as Node[]).flatMap((d) => patternNames(d.id as Node)));
      else if (decl) exportedList.push((decl.id as Node).name as string);
      for (const x of (s.specifiers as Node[] | undefined) ?? []) exportedList.push(nameOf(x.exported as Node));
    }
  }
  if (!starExport && !source.startsWith('#!')) {
    const directives = body.filter((s, i) => body.slice(0, i + 1).every((d) => typeof d.directive === 'string'));
    const at = directives.length ? directives[directives.length - 1]!.end : 0;
    edits.push({ start: at, end: at, text: `${at ? ' ' : ''}Object.defineProperty(module.exports, "__ascend_exports", { value: ${JSON.stringify(exportedList)} });${at ? '' : ' '}` });
  }

  let code = source;
  // back to front; at the same position the longer replacement goes first, insertions (start = end) last
  for (const e of edits.sort((a, b) => b.start - a.start || b.end - b.start - (a.end - a.start))) {
    const original = code.slice(e.start, e.end);
    const newlines = (original.match(/\n/g) ?? []).length;
    code = code.slice(0, e.start) + e.text + '\n'.repeat(newlines) + code.slice(e.end);
  }
  if (trailer.length) code = `${code.replace(/\s*$/, '')}\n${trailer.join(' ')}\n`;
  return { ok: true, code, isModule: true };
}
