/**
 * Standalone export of a finished project (milestone 2.6 part 2, ADR 0011).
 *
 * Pure: builds the list of files; the extension only writes them. The exported folder is a normal
 * project that runs without CODE//ASCEND — the learner's own files plus tests generated from the
 * mission's checks (visible *and* hidden), a README and the project files of the ecosystem:
 *
 * - Python: `test_<module>.py` for `python -m unittest` (standard library only)
 * - JavaScript: `<name>.test.js` for `node --test`, `package.json` with `"type": "module"`
 * - TypeScript: `<name>.test.ts` for `node --test` (Node's built-in type stripping), `package.json`
 *   and a `tsconfig.json` for the optional `npm run typecheck`
 *
 * The generated tests apply the same comparison rules as the harnesses (normalisation, strict
 * equality, tolerance, unordered lists, text) so they give the same verdict as inside the game.
 */
import { exportedNames, parseJavaScript } from '../analysis/javascript';
import type { LanguageId } from '../content/languages';
import type { CodeChallenge, TestCase } from '../content/schema';

export interface StandaloneSource {
  name: string;
  code: string;
}

export interface StandaloneInput {
  challenge: CodeChallenge;
  /** The learner's mission files, main file first. */
  files: StandaloneSource[];
  /** JavaScript/TypeScript: the names the main file exports — the tests import them. */
  exportedNames?: readonly string[];
  /** TypeScript: the compiler version CODE//ASCEND checks with (pinned for `npm run typecheck`). */
  typescriptVersion?: string;
}

export interface StandaloneFile {
  path: string;
  content: string;
}

export interface StandaloneProject {
  files: StandaloneFile[];
  /** Problems the learner should know about (for example a test that uses a name the main file does not export). */
  warnings: string[];
  commands: { run: string; test: string; typecheck?: string };
}

type Lang = 'js' | 'py';

// ------------------------------------------------------------------------------------------ literals

const JS_KEY = /^[A-Za-z_$][\w$]*$/;

function key(k: string, lang: Lang): string {
  if (lang === 'py') return JSON.stringify(k);
  if (k === '__proto__') return '["__proto__"]';
  return JS_KEY.test(k) ? k : JSON.stringify(k);
}

function flat(value: unknown, lang: Lang): string {
  if (value === null || value === undefined) return lang === 'py' ? 'None' : 'null';
  if (typeof value === 'boolean') return lang === 'py' ? (value ? 'True' : 'False') : String(value);
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => flat(v, lang)).join(', ')}]`;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return '{}';
  const body = entries.map(([k, v]) => `${key(k, lang)}: ${flat(v, lang)}`).join(', ');
  return lang === 'py' ? `{${body}}` : `{ ${body} }`;
}

/** A JSON value as a JavaScript or Python literal; long values are spread over several lines. */
export function literal(value: unknown, lang: Lang, indent = '', step = lang === 'py' ? '    ' : '  '): string {
  const inline = flat(value, lang);
  if (inline.length + indent.length <= 96 || value === null || typeof value !== 'object') return inline;
  const inner = indent + step;
  if (Array.isArray(value)) {
    if (value.length === 0) return inline;
    return `[\n${value.map((v) => inner + literal(v, lang, inner, step)).join(',\n')},\n${indent}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return inline;
  return `{\n${entries.map(([k, v]) => `${inner}${key(k, lang)}: ${literal(v, lang, inner, step)}`).join(',\n')},\n${indent}}`;
}

const indentLines = (code: string, indent: string) =>
  code
    .replace(/\r\n?/g, '\n')
    .trim()
    .split('\n')
    .map((l) => (l.trim() ? indent + l : ''))
    .join('\n');

/** Root identifiers a test refers to directly (`cart.add` → `cart`). */
const rootName = (fn: string) => fn.split('.')[0]!;

// ------------------------------------------------------------------------------------------ JavaScript / TypeScript

const JS_HELPERS: Record<string, string> = {
  normalize: `// Values are compared like CODE//ASCEND compares them: Sets become sorted lists, Maps plain objects,
// Dates ISO strings, and objects keep their own enumerable data fields.
function normalize(value, seen = new Set()) {
  if (Object.is(value, -0)) return 0; // CODE//ASCEND compares numbers with ===, so -0 equals 0
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (Array.isArray(value)) return value.map((v) => normalize(v, seen));
  const tag = Object.prototype.toString.call(value);
  if (tag === '[object Set]') return [...value].map((v) => normalize(v, seen)).sort((a, b) => (canonical(a) < canonical(b) ? -1 : canonical(a) > canonical(b) ? 1 : 0));
  if (tag === '[object Map]') return Object.fromEntries([...value].map(([k, v]) => [String(k), normalize(v, seen)]));
  if (tag === '[object Date]') return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
  const out = {};
  for (const k of Object.keys(value)) if (value[k] !== undefined && typeof value[k] !== 'function') out[k] = normalize(value[k], seen);
  return out;
}`,
  canonical: `function canonical(value) {
  return JSON.stringify(value, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v));
}`,
  unordered: `function assertUnordered(actual, expected) {
  if (!Array.isArray(actual) || !Array.isArray(expected)) return assert.deepStrictEqual(actual, expected);
  assert.deepStrictEqual(actual.map(canonical).sort(), expected.map(canonical).sort());
}`,
  approx: `function approxEqual(actual, expected, tolerance) {
  if (typeof expected === 'number' && typeof actual === 'number') {
    return Math.abs(actual - expected) <= Math.max(tolerance, tolerance * Math.max(Math.abs(actual), Math.abs(expected)));
  }
  if (Array.isArray(expected)) return Array.isArray(actual) && actual.length === expected.length && expected.every((e, i) => approxEqual(actual[i], e, tolerance));
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return false;
    const ka = Object.keys(actual).sort();
    const ke = Object.keys(expected).sort();
    return ka.length === ke.length && ka.every((k, i) => k === ke[i]) && ke.every((k) => approxEqual(actual[k], expected[k], tolerance));
  }
  return Object.is(actual, expected) || actual === expected;
}

function assertApprox(actual, expected, tolerance) {
  assert.ok(approxEqual(actual, expected, tolerance), \`\${JSON.stringify(actual)} is not within \${tolerance} of \${JSON.stringify(expected)}\`);
}`,
  text: `// Text is compared line by line, ignoring trailing spaces and trailing empty lines.
function normalizeText(text) {
  const lines = String(text).replace(/\\r\\n?/g, '\\n').split('\\n').map((l) => l.replace(/\\s+$/, ''));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines.join('\\n');
}

function assertText(actual, expected) {
  assert.equal(typeof actual, 'string');
  assert.equal(normalizeText(actual), normalizeText(expected));
}`,
  output: `function assertOutput(stdin, expected) {
  const run = spawnSync(process.execPath, [MAIN], { input: stdin, encoding: 'utf8', cwd: path.dirname(MAIN), timeout: 20000 });
  assert.equal(run.status, 0, run.stderr);
  assertText(run.stdout, expected);
}`,
  throws: `// Passes when the code throws an error of this class (or a subclass).
async function assertThrowsNamed(fn, name) {
  let thrown;
  try {
    const value = await fn();
    assert.fail(\`expected \${name} to be thrown, but it returned \${JSON.stringify(value)}\`);
  } catch (err) {
    if (err instanceof assert.AssertionError) throw err;
    thrown = err;
  }
  for (let proto = Object.getPrototypeOf(thrown); proto; proto = Object.getPrototypeOf(proto)) {
    if (proto.constructor?.name === name) return;
  }
  assert.fail(\`expected \${name}, but \${thrown?.name ?? typeof thrown} was thrown: \${thrown?.message ?? thrown}\`);
}`,
};

const isSimpleExpr = (expr: string) => /^[A-Za-z_$][\w$.]*(\(.*\))?$/s.test(expr.trim()) && !expr.includes('\n');

function jsCheck(actual: string, test: Extract<TestCase, { kind: 'call' | 'expr' }>, need: Set<string>, indent: string): string {
  const expected = literal(test.expected, 'js', indent);
  switch (test.compare) {
    case 'approx':
      need.add('normalize').add('canonical').add('approx');
      return `assertApprox(normalize(${actual}), ${expected}, ${test.tolerance ?? 1e-6});`;
    case 'unordered':
      need.add('normalize').add('canonical').add('unordered');
      return `assertUnordered(normalize(${actual}), ${expected});`;
    case 'text':
      need.add('text');
      return `assertText(${actual}, ${expected});`;
    default:
      need.add('normalize').add('canonical');
      if (test.expected === null || typeof test.expected !== 'object') return `assert.equal(normalize(${actual}), ${expected});`;
      return `assert.deepStrictEqual(normalize(${actual}), ${expected});`;
  }
}

function jsTest(test: TestCase, need: Set<string>): string {
  const I = '  ';
  const lines: string[] = [];
  const call = (fn: string, args: unknown[]) => `${fn}(${args.map((a) => literal(a, 'js', I)).join(', ')})`;
  const awaited = (expr: string) => `await ${isSimpleExpr(expr) ? expr.trim() : `(${expr.trim()})`}`;
  switch (test.kind) {
    case 'call':
      lines.push(I + jsCheck(`await ${call(test.function, test.args)}`, test, need, I));
      break;
    case 'expr':
      if (test.setup) lines.push(indentLines(test.setup, I));
      lines.push(I + jsCheck(awaited(test.expr), test, need, I));
      break;
    case 'stdout':
      need.add('text').add('output');
      lines.push(`${I}assertOutput(${JSON.stringify(test.stdin ?? '')}, ${JSON.stringify(test.expected)});`);
      break;
    case 'raises': {
      need.add('throws');
      const inner = I + I;
      const body = [...(test.setup ? [indentLines(test.setup, inner)] : []), `${inner}return ${test.function ? `await ${call(test.function, test.args)}` : awaited(test.expr ?? 'undefined')};`];
      lines.push(`${I}await assertThrowsNamed(async () => {`, ...body, `${I}}, ${JSON.stringify(test.exception)});`);
      break;
    }
  }
  return `test(${JSON.stringify(test.name)}, async () => {\n${lines.join('\n')}\n});`;
}

function jsTestFile(input: StandaloneInput, mainName: string, typescript: boolean, warnings: string[]): string {
  const { challenge } = input;
  const exported = new Set((input.exportedNames ?? []).filter((n) => n !== 'default' && JS_KEY.test(n)));
  const need = new Set<string>();
  const tests = challenge.tests.map((t) => jsTest(t, need));
  const used = challenge.tests.flatMap((t) => ('function' in t && t.function ? [rootName(t.function)] : []));
  const missing = [...new Set(used.filter((n) => !exported.has(n)))];
  if (missing.length) warnings.push(`The tests call ${missing.map((n) => `\`${n}\``).join(', ')}, which ${mainName} does not export — add \`export\` so the tests can import it.`);
  if (exported.size === 0 && challenge.tests.some((t) => t.kind !== 'stdout')) warnings.push(`${mainName} exports nothing, so the tests cannot import its functions. Add \`export\` to the functions they use.`);

  const order = ['normalize', 'canonical', 'unordered', 'approx', 'text', 'output', 'throws'];
  const header = [
    `// Tests for ${challenge.title} — generated by CODE//ASCEND from the mission's checks.`,
    `// Run them with: npm test   (Node.js ${typescript ? '22.18' : '18'} or newer, built-in modules only)`,
    ...(typescript ? ['// This file is not part of the type check (see tsconfig.json).'] : []),
    "import assert from 'node:assert/strict';",
    ...(need.has('output') ? ["import { spawnSync } from 'node:child_process';", "import path from 'node:path';", "import { fileURLToPath } from 'node:url';"] : []),
    "import { test } from 'node:test';",
    ...(exported.size ? [`import { ${[...exported].sort().join(', ')} } from './${mainName}';`] : []),
    ...(need.has('output') ? ['', `const MAIN = fileURLToPath(new URL('./${mainName}', import.meta.url));`] : []),
  ];
  const helpers = order.filter((h) => need.has(h)).map((h) => JS_HELPERS[h]!);
  return [header.join('\n'), ...helpers, ...tests].join('\n\n') + '\n';
}

// ------------------------------------------------------------------------------------------ Python

const PY_HEADER = (title: string, module: string, main: string) => `"""Tests for ${title.replace(/"/g, "'")} — generated by CODE//ASCEND from the mission's checks.

Run them with:  python -m unittest -v
They use only the standard library and compare values the way CODE//ASCEND does.
"""
import contextlib
import json
import math
import os
import subprocess
import sys
import unittest
from collections import Counter

from ${module} import *  # noqa: F401,F403 - the tests use the module's names directly

HERE = os.path.dirname(os.path.abspath(__file__))
MAIN = os.path.join(HERE, ${JSON.stringify(main)})


def _normalize(value):
    if isinstance(value, (list, tuple)):
        return [_normalize(v) for v in value]
    if isinstance(value, (set, frozenset)):
        items = [_normalize(v) for v in value]
        try:
            return sorted(items)
        except TypeError:
            return sorted(items, key=repr)
    if isinstance(value, dict):
        return {(k if isinstance(k, str) else str(k)): _normalize(v) for k, v in value.items()}
    return value


def _strict(actual, expected):
    """Equality without Python's 1 == True: booleans, numbers, None and strings must match in kind."""
    if isinstance(expected, bool) or isinstance(actual, bool):
        return type(actual) is type(expected) and actual == expected
    if isinstance(expected, list):
        return isinstance(actual, list) and len(actual) == len(expected) and all(_strict(a, e) for a, e in zip(actual, expected))
    if isinstance(expected, dict):
        return isinstance(actual, dict) and set(actual) == set(expected) and all(_strict(actual[k], expected[k]) for k in expected)
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        return actual == expected
    if expected is None:
        return actual is None
    return type(actual) is type(expected) and actual == expected


def _approx(actual, expected, tolerance):
    if isinstance(expected, bool) or isinstance(actual, bool):
        return _strict(actual, expected)
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        return math.isclose(actual, expected, rel_tol=tolerance, abs_tol=tolerance)
    if isinstance(expected, list):
        return isinstance(actual, list) and len(actual) == len(expected) and all(_approx(a, e, tolerance) for a, e in zip(actual, expected))
    if isinstance(expected, dict):
        return isinstance(actual, dict) and set(actual) == set(expected) and all(_approx(actual[k], expected[k], tolerance) for k in expected)
    return _strict(actual, expected)


def _text(text):
    lines = [line.rstrip() for line in str(text).replace("\\r\\n", "\\n").replace("\\r", "\\n").split("\\n")]
    while lines and lines[-1] == "":
        lines.pop()
    return "\\n".join(lines)


class MissionTest(unittest.TestCase):
    maxDiff = None

    def check(self, actual, expected, mode="exact", tolerance=1e-6):
        if mode == "text":
            self.assertIsInstance(actual, str)
            self.assertEqual(_text(actual), _text(expected))
            return
        actual = _normalize(actual)
        if mode == "unordered" and isinstance(actual, list) and isinstance(expected, list):
            canon = lambda v: json.dumps(v, sort_keys=True, default=repr)  # noqa: E731
            self.assertEqual(Counter(map(canon, actual)), Counter(map(canon, expected)))
            return
        ok = _approx(actual, expected, tolerance) if mode == "approx" else _strict(actual, expected)
        if not ok:
            self.assertEqual(actual, expected)  # shows the difference
            self.fail(f"{actual!r} is not {expected!r} (the types differ)")

    def check_output(self, stdin, expected):
        env = {**os.environ, "PYTHONIOENCODING": "utf-8"}
        run = subprocess.run([sys.executable, MAIN], input=stdin, capture_output=True, text=True, encoding="utf-8", env=env, cwd=HERE, timeout=20)
        self.assertEqual(run.returncode, 0, run.stderr)
        self.check(run.stdout, expected, "text")

    @contextlib.contextmanager
    def raises(self, name):
        """Passes when the block raises an exception of this class (or a subclass)."""
        try:
            yield
        except Exception as exc:  # noqa: BLE001 - inspected below
            if not any(cls.__name__ == name for cls in type(exc).__mro__):
                self.fail(f"expected {name}, but {type(exc).__name__} was raised: {exc}")
        else:
            self.fail(f"expected {name} to be raised")
`;

const PY_IDENT = /^[A-Za-z_]\w*$/;

function pyCall(fn: string, args: unknown[], kwargs: Record<string, unknown>, indent: string): string {
  const parts = args.map((a) => literal(a, 'py', indent));
  const named = Object.entries(kwargs);
  if (named.every(([k]) => PY_IDENT.test(k))) parts.push(...named.map(([k, v]) => `${k}=${literal(v, 'py', indent)}`));
  else if (named.length) parts.push(`**${literal(kwargs, 'py', indent)}`);
  return `${fn}(${parts.join(', ')})`;
}

function pyCheck(actual: string, test: Extract<TestCase, { kind: 'call' | 'expr' }>, indent: string): string {
  const expected = literal(test.expected, 'py', indent);
  const mode = test.compare === 'exact' ? '' : `, ${JSON.stringify(test.compare)}`;
  const tol = test.compare === 'approx' && test.tolerance !== undefined ? `, ${test.tolerance}` : '';
  return `self.check(${actual}, ${expected}${mode}${tol})`;
}

function pyTest(test: TestCase, used: Set<string>): string {
  const I = '        ';
  let name = `test_${test.id.replace(/\W/g, '_')}`;
  while (used.has(name)) name += '_';
  used.add(name);
  const lines: string[] = [`    def ${name}(self):`, `${I}${JSON.stringify(test.name)}`];
  switch (test.kind) {
    case 'call':
      lines.push(I + pyCheck(pyCall(test.function, test.args, test.kwargs, I), test, I));
      break;
    case 'expr':
      if (test.setup) lines.push(indentLines(test.setup, I));
      lines.push(I + pyCheck(test.expr.trim(), test, I));
      break;
    case 'stdout':
      lines.push(`${I}self.check_output(${JSON.stringify(test.stdin ?? '')}, ${JSON.stringify(test.expected)})`);
      break;
    case 'raises': {
      const inner = I + '    ';
      lines.push(`${I}with self.raises(${JSON.stringify(test.exception)}):`);
      if (test.setup) lines.push(indentLines(test.setup, inner));
      lines.push(inner + (test.function ? pyCall(test.function, test.args, test.kwargs, inner) : (test.expr ?? 'None').trim()));
      break;
    }
  }
  return lines.join('\n');
}

// ------------------------------------------------------------------------------------------ project

function readme(challenge: CodeChallenge, files: StandaloneSource[], testFile: string, commands: StandaloneProject['commands'], requirement: string): string {
  const hidden = challenge.tests.filter((t) => t.hidden).length;
  return [
    `# ${challenge.title}`,
    '',
    challenge.objective,
    '',
    '## Briefing',
    '',
    challenge.briefing,
    '',
    '## Files',
    '',
    ...files.map((f, i) => `- \`${f.name}\`${i === 0 ? ' — main file' : ''}`),
    `- \`${testFile}\` — ${challenge.tests.length} tests generated from the mission's checks${hidden ? ` (${hidden} of them were hidden during the mission)` : ''}`,
    '',
    '## Run',
    '',
    `Requires ${requirement}. No dependencies need to be installed to run the program or the tests.`,
    '',
    '```bash',
    commands.run,
    commands.test,
    ...(commands.typecheck ? ['', '# optional: the strict type check CODE//ASCEND used', 'npm install', commands.typecheck] : []),
    '```',
    '',
    `Skills: ${challenge.skills.join(', ')}`,
    '',
    '## Next steps',
    '',
    '- Start your own history: `git init`, `git add .`, `git commit -m "Initial version"`.',
    '- This is your code. Choose a license before you publish it.',
    '',
    '_Built while learning with CODE//ASCEND._',
    '',
  ].join('\n');
}

const RELATIVE_IMPORT = /\b(?:from|import)\s*['"](\.{1,2}\/[^'"]+)['"]/g;

/** Relative imports without a file extension work inside CODE//ASCEND but not in Node's ES module loader. */
function extensionWarnings(files: StandaloneSource[]): string[] {
  const out: string[] = [];
  for (const f of files) {
    const bare = [...f.code.matchAll(RELATIVE_IMPORT)].map((m) => m[1]!).filter((s) => !/\.[cm]?[jt]s$/.test(s));
    if (bare.length) out.push(`${f.name} imports ${bare.map((s) => `'${s}'`).join(', ')} without a file extension. Node needs the full name (for example './parser.js') — add it, or the exported project will not start.`);
  }
  return out;
}

/** Node runs TypeScript files directly (type stripping, no flag) from 22.18 on, and in every 23.6+ release. */
export function nodeRunsTypeScript(version: string): boolean {
  const m = /^v?(\d+)\.(\d+)/.exec(version.trim());
  if (!m) return false;
  const [major, minor] = [Number(m[1]), Number(m[2])];
  return major > 23 || (major === 23 && minor >= 6) || (major === 22 && minor >= 18);
}

const PLAIN_FILE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;

export function buildStandaloneProject(input: StandaloneInput): StandaloneProject {
  const { challenge, files } = input;
  const main = files[0];
  if (!main) throw new Error('A project export needs at least the main file.');
  // defence in depth: content schemas already restrict names; an export never writes outside its folder
  for (const f of files) if (!PLAIN_FILE.test(f.name)) throw new Error(`"${f.name}" is not a plain file name`);
  if (challenge.language === 'java') throw new Error('Exporting Java projects is not available yet — the Java test generator comes with the first Java project (ADR 0014).');
  const warnings: string[] = [];
  const base = main.name.replace(/\.[^.]+$/, '');
  const out: StandaloneFile[] = files.map((f) => ({ path: f.name, content: f.code }));

  if (challenge.language === 'python') {
    const testFile = `test_${base}.py`;
    const used = new Set<string>();
    const body = challenge.tests.map((t) => pyTest(t, used)).join('\n\n');
    out.push({ path: testFile, content: `${PY_HEADER(challenge.title, base, main.name)}\n${body}\n\n\nif __name__ == "__main__":\n    unittest.main()\n` });
    const commands = { run: `python ${main.name}`, test: 'python -m unittest -v' };
    out.push({ path: 'README.md', content: readme(challenge, files, testFile, commands, 'Python 3.9 or newer') });
    out.push({ path: '.gitignore', content: '__pycache__/\n*.pyc\n.venv/\n' });
    return { files: out, warnings, commands };
  }

  const typescript = challenge.language === 'typescript';
  const testFile = `${base}.test.${typescript ? 'ts' : 'js'}`;
  warnings.push(...extensionWarnings(files));
  out.push({ path: testFile, content: jsTestFile(input, main.name, typescript, warnings) });
  const commands = { run: 'npm start', test: 'npm test', ...(typescript ? { typecheck: 'npm run typecheck' } : {}) };
  const pkg = {
    name: `code-ascend-${challenge.localId}`,
    version: '1.0.0',
    private: true,
    description: challenge.objective.replace(/[`*_]/g, ''),
    type: 'module',
    main: main.name,
    scripts: { start: `node ${main.name}`, test: `node --test ${testFile}`, ...(typescript ? { typecheck: 'tsc -p tsconfig.json' } : {}) },
    engines: { node: typescript ? '>=22.18' : '>=18' },
    ...(typescript ? { devDependencies: { '@types/node': '^24.0.0', typescript: `~${input.typescriptVersion ?? '6.0.3'}` } } : {}),
  };
  out.push({ path: 'package.json', content: `${JSON.stringify(pkg, null, 2)}\n` });
  if (typescript) {
    const tsconfig = {
      compilerOptions: {
        strict: true,
        target: 'ES2022',
        lib: ['ES2022'],
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        allowImportingTsExtensions: true,
        verbatimModuleSyntax: true,
        erasableSyntaxOnly: true,
        types: ['node'],
        noEmit: true,
        skipLibCheck: true,
      },
      include: ['*.ts'],
      exclude: ['*.test.ts'],
    };
    out.push({ path: 'tsconfig.json', content: `${JSON.stringify(tsconfig, null, 2)}\n` });
  }
  out.push({ path: 'README.md', content: readme(challenge, files, testFile, { ...commands, run: `npm start   # or: node ${main.name}` }, typescript ? 'Node.js 22.18 or newer (it runs TypeScript directly)' : 'Node.js 18 or newer') });
  out.push({ path: '.gitignore', content: 'node_modules/\n' });
  return { files: out, warnings, commands };
}

/**
 * Names the main file exports, for the generated test imports. TypeScript is erased first
 * (`erase` is the lazily loaded compiler's type erasure); Python needs none.
 */
export function mainExports(language: LanguageId, code: string, erase?: (ts: string) => string | null): string[] {
  if (language === 'python') return [];
  const js = language === 'typescript' ? erase?.(code) : code;
  if (js === undefined || js === null) return [];
  const parsed = parseJavaScript(js);
  return parsed.ok ? exportedNames(parsed.ast) : [];
}
