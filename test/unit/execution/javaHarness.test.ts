/**
 * The Java harness with a real JDK (ADR 0014). Skipped with a message when no JDK 17+ is found
 * (set ASCEND_JAVA to a JDK's java executable to run them).
 */
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { QualityRule, TestCase } from '../../../src/core/content/schema';
import { findJava, javaExecutor } from '../../helpers/java';
import { tempDir } from '../../helpers/python';

const java = await findJava();
let dir = '';
let n = 0;

beforeAll(async () => {
  dir = await tempDir('java');
});
afterAll(async () => {
  if (dir) await fsp.rm(dir, { recursive: true, force: true });
});

async function write(files: Record<string, string>): Promise<string> {
  const sub = path.join(dir, `case-${++n}`);
  await fsp.mkdir(sub, { recursive: true });
  for (const [name, code] of Object.entries(files)) await fsp.writeFile(path.join(sub, name), code, 'utf8');
  return sub;
}

async function runTests(files: Record<string, string>, main: string, tests: Partial<TestCase>[], quality: QualityRule[] = []) {
  const sub = await write(files);
  const full = tests.map((t, i) => ({ id: `t${i}`, name: `t${i}`, hidden: false, args: [], kwargs: {}, compare: 'exact', ...t }) as TestCase);
  return javaExecutor(path.join(dir, 'runs')).runTests(java!, { solutionPath: path.join(sub, main), tests: full, quality, bonus: [] });
}

const FORMATTER = `public class SignalFormatter {
    static String format(String name, double strength, int channel) {
        return String.format("%s | %.1f%% | CH-%02d", name.toUpperCase(), strength, channel);
    }

    static int total(java.util.List<Integer> values) {
        int sum = 0;
        for (int v : values) sum += v;
        return sum;
    }

    static int[] doubled(int[] values) {
        int[] out = new int[values.length];
        for (int i = 0; i < values.length; i++) out[i] = values[i] * 2;
        return out;
    }

    static int parse(String text) {
        if (text.isBlank()) throw new IllegalArgumentException("empty");
        return Integer.parseInt(text.trim());
    }
}
`;

describe.skipIf(!java)('Java harness: tests mode', () => {
  it('calls static methods with converted arguments and compares like the other harnesses', async () => {
    const o = await runTests({ 'SignalFormatter.java': FORMATTER }, 'SignalFormatter.java', [
      { kind: 'call', function: 'format', args: ['nova', 87.456, 7], expected: 'NOVA | 87.5% | CH-07' },
      { kind: 'call', function: 'total', args: [[1, 2, 3]], expected: 6 },
      { kind: 'call', function: 'doubled', args: [[1, 5]], expected: [2, 10] },
      { kind: 'call', function: 'total', args: [[1]], expected: 2 },
    ]);
    expect(o.result?.status).toBe('ok');
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'passed', 'passed', 'failed']);
    expect(o.result?.tests[3]?.message).toMatch(/differs/);
  });

  it('reports a compile error with its line, like a syntax error', async () => {
    const o = await runTests({ 'Broken.java': 'public class Broken {\n    static int f() {\n        return 1\n    }\n}\n' }, 'Broken.java', [{ kind: 'call', function: 'f', expected: 1 }]);
    expect(o.result?.status).toBe('syntax-error');
    expect(o.result?.syntax?.line).toBe(3);
    expect(o.result?.syntax?.message).toMatch(/';' expected/);
  });

  it('runs expression tests with setup statements, inside the main class', async () => {
    const o = await runTests({ 'SignalFormatter.java': FORMATTER }, 'SignalFormatter.java', [
      { kind: 'expr', setup: 'int[] base = {3, 4};', expr: 'doubled(base)[1] + total(java.util.List.of(1, 1))', expected: 10 },
    ]);
    expect(o.result?.tests[0]?.status).toBe('passed');
  });

  it('matches thrown exceptions by class name, including superclasses', async () => {
    const o = await runTests({ 'SignalFormatter.java': FORMATTER }, 'SignalFormatter.java', [
      { kind: 'raises', function: 'parse', args: ['  '], exception: 'IllegalArgumentException' },
      { kind: 'raises', function: 'parse', args: ['x'], exception: 'RuntimeException' },
      { kind: 'raises', function: 'parse', args: ['7'], exception: 'IllegalArgumentException' },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['passed', 'passed', 'failed']);
  });

  it('checks printed output with stdin', async () => {
    const echo = 'import java.util.Scanner;\n\npublic class Echo {\n    public static void main(String[] args) {\n        Scanner in = new Scanner(System.in);\n        while (in.hasNextLine()) System.out.println("> " + in.nextLine().toUpperCase());\n    }\n}\n';
    const o = await runTests({ 'Echo.java': echo }, 'Echo.java', [{ kind: 'stdout', stdin: 'ping\nrelay\n', expected: '> PING\n> RELAY\n' }]);
    expect(o.result?.tests[0]?.status).toBe('passed');
  });

  it('converts records in both directions and loads sibling files', async () => {
    const files = {
      'Fleet.java': 'import java.util.List;\n\npublic class Fleet {\n    static Ship strongest(List<Ship> ships) {\n        Ship best = ships.get(0);\n        for (Ship s : ships) if (s.power() > best.power()) best = s;\n        return best;\n    }\n}\n',
      'Ship.java': 'public record Ship(String name, int power) {}\n',
    };
    const o = await runTests(files, 'Fleet.java', [{ kind: 'call', function: 'strongest', args: [[{ name: 'a', power: 2 }, { name: 'b', power: 5 }]], expected: { name: 'b', power: 5 } }]);
    expect(o.result?.tests[0]?.status).toBe('passed');
  });

  it('names a missing method, stops an endless loop and marks the rest as not run', async () => {
    const code = 'public class Loop {\n    static int spin() {\n        while (true) { }\n    }\n    static int one() { return 1; }\n}\n';
    const o = await runTests({ 'Loop.java': code }, 'Loop.java', [
      { kind: 'call', function: 'nope', expected: 1 },
      { kind: 'call', function: 'spin', expected: 1, timeoutMs: 800 },
      { kind: 'call', function: 'one', expected: 1 },
    ]);
    expect(o.result?.tests.map((t) => t.status)).toEqual(['failed', 'timeout', 'not-run']);
    expect(o.result?.tests[0]?.message).toMatch(/Method `nope` not found/);
  });

  it('reports runtime errors with the line in the learner file', async () => {
    const code = 'public class Crash {\n    static int at(int[] values, int i) {\n        return values[i];\n    }\n}\n';
    const o = await runTests({ 'Crash.java': code }, 'Crash.java', [{ kind: 'call', function: 'at', args: [[1], 3], expected: 1 }]);
    expect(o.result?.tests[0]?.status).toBe('error');
    expect(o.result?.tests[0]?.error?.type).toBe('ArrayIndexOutOfBoundsException');
    expect(o.result?.tests[0]?.error?.line).toBe(3);
  });

  it('checks the Java quality rules', async () => {
    const code = 'public class Rules {\n    static int sum(int a, int b) {\n        System.out.println(a);\n        return Math.addExact(a, b);\n    }\n}\n';
    const o = await runTests({ 'Rules.java': code }, 'Rules.java', [{ kind: 'call', function: 'sum', args: [1, 2], expected: 3 }], [
      { rule: 'require-function', name: 'sum' },
      { rule: 'forbid-call', name: 'println' },
      { rule: 'require-call', name: 'addExact' },
    ]);
    expect(o.result?.quality.map((q) => [q.rule, q.passed])).toEqual([
      ['require-function', true],
      ['forbid-call', false],
      ['require-call', true],
    ]);
    expect(o.result?.quality[1]?.line).toBe(3);
  });
});

describe.skipIf(!java)('Java harness: run mode', () => {
  it('runs main with stdin and captures the output', async () => {
    const sub = await write({ 'Hello.java': 'public class Hello {\n    public static void main(String[] args) throws Exception {\n        var name = new java.io.BufferedReader(new java.io.InputStreamReader(System.in)).readLine();\n        System.out.println("hello, " + name + " · ✓");\n    }\n}\n' });
    const o = await javaExecutor(path.join(dir, 'runs')).runProgram(java!, path.join(sub, 'Hello.java'), 'grid\n');
    expect(o.result?.run?.stdout).toBe('hello, grid · ✓\n');
    expect(o.result?.run?.error ?? null).toBeNull();
  });

  it('formats numbers and letters the same on every machine (Locale.ROOT, not the OS language)', async () => {
    const sub = await write({ 'Format.java': 'public class Format {\n    public static void main(String[] args) {\n        System.out.println(String.format("%.2f|%,d", 2.5, 1234567) + "|" + "title".toUpperCase());\n    }\n}\n' });
    const o = await javaExecutor(path.join(dir, 'runs')).runProgram(java!, path.join(sub, 'Format.java'), undefined);
    expect(o.result?.run?.stdout).toBe('2.50|1,234,567|TITLE\n');
  });
});
