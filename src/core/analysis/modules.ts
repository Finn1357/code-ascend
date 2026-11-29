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

  const edits: { start: number; end: number; text: string }[] = [];
  const trailer: string[] = [];
  let tmp = 0;
  const replace = (start: number, end: number, text: string) => edits.push({ start, end, text });

  for (const s of body) {
    if (s.type === 'ImportDeclaration') {
      const spec = JSON.stringify(mapSpec(String((s.source as Node).value)));
      const specifiers = s.specifiers as Node[];
      const parts: string[] = [];
      const def = specifiers.find((x) => x.type === 'ImportDefaultSpecifier');
      const ns = specifiers.find((x) => x.type === 'ImportNamespaceSpecifier');
      const named = specifiers.filter((x) => x.type === 'ImportSpecifier');
      if (specifiers.length === 0) parts.push(`require(${spec});`);
      else {
        const holder = specifiers.length > 1 ? `__ascend_m${++tmp}` : undefined;
        const mod = holder ?? `require(${spec})`;
        if (holder) parts.push(`const ${holder} = require(${spec});`);
        if (ns) parts.push(`const ${(ns.local as Node).name as string} = ${mod};`);
        if (def) parts.push(`const ${(def.local as Node).name as string} = (${DEFAULT_PICK})(${mod});`);
        if (named.length) {
          const fields = named.map((x) => {
            const imported = nameOf(x.imported as Node);
            const local = (x.local as Node).name as string;
            return imported === local ? local : `${JSON.stringify(imported)}: ${local}`;
          });
          parts.push(`const { ${fields.join(', ')} } = ${mod};`);
        }
      }
      replace(s.start, s.end, parts.join(' '));
    } else if (s.type === 'ExportNamedDeclaration') {
      const decl = s.declaration as Node | null;
      if (decl) {
        replace(s.start, decl.start, '');
        const names =
          decl.type === 'VariableDeclaration' ? (decl.declarations as Node[]).flatMap((d) => patternNames(d.id as Node)) : [((decl.id as Node).name as string)];
        for (const n of names) trailer.push(`module.exports.${n} = ${n};`);
      } else if (s.source) {
        const spec = JSON.stringify(mapSpec(String((s.source as Node).value)));
        const parts = (s.specifiers as Node[]).map(
          (x) => `Object.defineProperty(module.exports, ${JSON.stringify(nameOf(x.exported as Node))}, { enumerable: true, get: () => require(${spec})[${JSON.stringify(nameOf(x.local as Node))}] });`,
        );
        replace(s.start, s.end, parts.join(' '));
      } else {
        replace(s.start, s.end, '');
        for (const x of s.specifiers as Node[]) trailer.push(`module.exports[${JSON.stringify(nameOf(x.exported as Node))}] = ${nameOf(x.local as Node)};`);
      }
    } else if (s.type === 'ExportDefaultDeclaration') {
      const decl = s.declaration as Node;
      const named = (decl.type === 'FunctionDeclaration' || decl.type === 'ClassDeclaration') && decl.id;
      if (named) {
        replace(s.start, decl.start, '');
        trailer.push(`module.exports.default = ${(decl.id as Node).name as string};`);
      } else {
        replace(s.start, decl.start, 'module.exports.default = ');
      }
    } else if (s.type === 'ExportAllDeclaration') {
      const spec = JSON.stringify(mapSpec(String((s.source as Node).value)));
      replace(s.start, s.end, s.exported ? `module.exports[${JSON.stringify(nameOf(s.exported as Node))}] = require(${spec});` : `Object.assign(module.exports, require(${spec}));`);
    }
  }

  let code = source;
  for (const e of edits.sort((a, b) => b.start - a.start)) {
    const original = code.slice(e.start, e.end);
    const newlines = (original.match(/\n/g) ?? []).length;
    code = code.slice(0, e.start) + e.text + '\n'.repeat(newlines) + code.slice(e.end);
  }
  if (trailer.length) code = `${code.replace(/\s*$/, '')}\n${trailer.join(' ')}\n`;
  return { ok: true, code, isModule: true };
}
