/** Host-side static analysis of learner JavaScript (no execution). */
import { describe, expect, it } from 'vitest';
import { analyzeJavaScript, checkJsRule, parseJavaScript, type EsNode } from '../../src/core/analysis/javascript';
import type { QualityRule } from '../../src/core/content/schema';

function ast(source: string): EsNode {
  const parsed = parseJavaScript(source);
  if (!parsed.ok) throw new Error(parsed.syntax.message);
  return parsed.ast;
}

const check = (source: string, rule: QualityRule) => checkJsRule(ast(source), source, rule);

describe('parseJavaScript', () => {
  it('reports syntax errors with a 1-based line and column and the offending line', () => {
    const parsed = parseJavaScript('const a = 1;\nconst b = ;\n');
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.syntax).toMatchObject({ type: 'SyntaxError', line: 2, column: 11, text: 'const b = ;' });
      expect(parsed.syntax.message).not.toMatch(/\(\d+:\d+\)/);
    }
  });

  it('accepts modern syntax (optional chaining, class fields, top-level code)', () => {
    expect(parseJavaScript('class A { #x = 1; get x() { return this.#x; } }\nconst v = globalThis?.a ?? 2;\n').ok).toBe(true);
  });
});

describe('quality rules', () => {
  it('forbid-node / require-node use ESTree node types', () => {
    const src = 'function f(xs) {\n  for (const x of xs) {}\n  return xs.map((x) => x * 2);\n}\n';
    expect(check(src, { rule: 'forbid-node', node: 'ForOfStatement' })).toMatchObject({ passed: false, line: 2 });
    expect(check(src, { rule: 'require-node', node: 'ArrowFunctionExpression' }).passed).toBe(true);
    expect(check(src, { rule: 'require-node', node: 'TemplateLiteral' }).passed).toBe(false);
  });

  it('forbid-call / require-call match plain and method calls', () => {
    const src = 'const total = [1, 2].reduce((a, b) => a + b, 0);\nconst n = parseInt("4", 10);\n';
    expect(check(src, { rule: 'require-call', name: 'reduce' }).passed).toBe(true);
    expect(check(src, { rule: 'forbid-call', name: 'parseInt' })).toMatchObject({ passed: false, line: 2 });
    expect(check(src, { rule: 'forbid-call', name: 'eval' }).passed).toBe(true);
  });

  it('require-function accepts declarations and function-valued constants at the top level only', () => {
    const src = 'function a() {}\nconst b = () => 1;\nconst c = 3;\nfunction outer() { function inner() {} }\n';
    expect(check(src, { rule: 'require-function', name: 'a' }).passed).toBe(true);
    expect(check(src, { rule: 'require-function', name: 'b' }).passed).toBe(true);
    expect(check(src, { rule: 'require-function', name: 'c' }).passed).toBe(false);
    expect(check(src, { rule: 'require-function', name: 'inner' }).passed).toBe(false);
  });

  it('max-function-lines ignores blank lines, comments and lone braces', () => {
    const src = 'function f() {\n  // comment\n\n  const a = 1;\n  if (a) {\n    return a;\n  }\n  return 0;\n}\n';
    // significant: "function f() {", "const a = 1;", "if (a) {", "return a;", "return 0;" = 5
    expect(check(src, { rule: 'max-function-lines', max: 5 }).passed).toBe(true);
    expect(check(src, { rule: 'max-function-lines', max: 4 })).toMatchObject({ passed: false, line: 1 });
    expect(check('const g = () => {\n  return 1;\n};\n', { rule: 'max-function-lines', max: 1, function: 'g' }).passed).toBe(false);
  });

  it('max-nesting counts blocks, resets in functions and keeps else-if chains flat', () => {
    const chain = 'function grade(n) {\n  if (n > 90) {\n    return "A";\n  } else if (n > 80) {\n    return "B";\n  } else if (n > 70) {\n    return "C";\n  }\n  return "F";\n}\n';
    expect(check(chain, { rule: 'max-nesting', max: 1 }).passed).toBe(true);
    const deep = 'for (const a of [1]) {\n  for (const b of [2]) {\n    if (a < b) {\n      console.log(a);\n    }\n  }\n}\n';
    expect(check(deep, { rule: 'max-nesting', max: 2 })).toMatchObject({ passed: false, line: 3 });
    const callback = 'for (const a of [1]) {\n  [1].forEach((x) => {\n    if (x) {}\n  });\n}\n';
    expect(check(callback, { rule: 'max-nesting', max: 1 }).passed).toBe(true);
  });

  it('no-var, strict-equality and no-empty-catch flag the first offending line', () => {
    expect(check('let a = 1;\nvar b = 2;\n', { rule: 'no-var' })).toMatchObject({ passed: false, line: 2 });
    expect(check('const ok = 1 === 1;\nconst bad = 1 != "1";\n', { rule: 'strict-equality' })).toMatchObject({ passed: false, line: 2 });
    expect(check('try { x(); } catch (e) { console.log(e); }\n', { rule: 'no-empty-catch' }).passed).toBe(true);
    expect(check('try {\n  x();\n} catch {\n}\n', { rule: 'no-empty-catch' })).toMatchObject({ passed: false, line: 3 });
  });

  it('uses a custom message when the content provides one', () => {
    expect(check('var a;', { rule: 'no-var', message: 'Upgrade to let/const.' }).message).toBe('Upgrade to let/const.');
  });

  it('analyzeJavaScript returns the syntax error and skips rules', () => {
    const report = analyzeJavaScript('function (', [{ rule: 'no-var' }], [{ id: 'b', rule: { rule: 'no-var' } }]);
    expect(report.syntax?.line).toBe(1);
    expect(report.quality).toEqual([]);
    const ok = analyzeJavaScript('const a = 1;', [{ rule: 'no-var' }], [{ id: 'b', rule: { rule: 'require-call', name: 'map' } }]);
    expect(ok.quality[0]?.passed).toBe(true);
    expect(ok.bonus[0]).toMatchObject({ id: 'b', passed: false });
  });
});
