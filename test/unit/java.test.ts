/**
 * Java support (Phase 4, ADR 0014) — everything that does not need a JDK: language registry, class and
 * file names, runtime detection (parsing real `java` output formats), the executor command, the test
 * preview and the export guard. Runs on every machine.
 */
import { describe, expect, it } from 'vitest';
import { describeTest } from '../../src/core/challenges/evaluator';
import { LANGUAGE_INFO, RUNTIME_OF, javaClassName, languageForFence, missionFileName } from '../../src/core/content/languages';
import { QUALITY_RULES_BY_LANGUAGE, TestCaseSchema } from '../../src/core/content/schema';
import { DEFAULT_DOCKER_IMAGES, HARNESS_PATHS, createExecutor } from '../../src/core/execution/executors';
import { JAVA_FLAGS } from '../../src/core/execution/javaExecutor';
import { detectJava, javaCandidates, parseJavaProbe } from '../../src/core/execution/javaRuntime';
import type { ExecRequest, ExecResult, ProcessRunner } from '../../src/core/execution/processRunner';
import { nodeFs } from '../../src/core/content/nodeFs';
import { loadPack } from '../../src/core/content/packLoader';
import { ROOT } from '../helpers/python';
import path from 'node:path';

const TEMURIN_21 = {
  stderr: [
    'Property settings:',
    '    file.encoding = UTF-8',
    '    java.home = C:\\Program Files\\Eclipse Adoptium\\jdk-21.0.5.11-hotspot',
    '    java.specification.version = 21',
    '    java.version = 21.0.5',
    '    java.vm.name = OpenJDK 64-Bit Server VM',
    '',
    'openjdk version "21.0.5" 2024-10-15 LTS',
  ].join('\n'),
  stdout: ['java.base@21.0.5', 'java.compiler@21.0.5', 'jdk.compiler@21.0.5', 'jdk.jshell@21.0.5'].join('\n'),
};
const JRE_17 = { stderr: '    java.home = /usr/lib/jvm/jre-17\n    java.version = 17.0.9\n', stdout: 'java.base@17.0.9\njava.logging@17.0.9\n' };
const JDK_8 = { stderr: '    java.home = /opt/jdk8/jre\n    java.version = 1.8.0_392\n', stdout: '' };

function fakeRunner(byCommand: Record<string, { stdout: string; stderr: string } | 'missing'>): ProcessRunner & { calls: ExecRequest[] } {
  const calls: ExecRequest[] = [];
  return {
    calls,
    async run(req: ExecRequest): Promise<ExecResult> {
      calls.push(req);
      const out = byCommand[req.command] ?? 'missing';
      if (out === 'missing') return { exitCode: null, stdout: '', stderr: '', timedOut: false, cancelled: false, truncated: false, durationMs: 1, spawnError: 'ENOENT' } as ExecResult;
      return { exitCode: 0, stdout: out.stdout, stderr: out.stderr, timedOut: false, cancelled: false, truncated: false, durationMs: 1 } as ExecResult;
    },
  };
}

describe('Java in the language registry', () => {
  it('is a language with its own runtime, harness and Docker image', () => {
    expect(LANGUAGE_INFO.java).toMatchObject({ title: 'Java', extension: '.java', fences: ['java'] });
    expect(RUNTIME_OF.java).toBe('java');
    expect(languageForFence('java')).toBe('java');
    expect(HARNESS_PATHS.java).toEqual(['runtime', 'java', 'AscendHarness.java']);
    expect(DEFAULT_DOCKER_IMAGES.java).toBe('eclipse-temurin:21-jdk');
    expect(QUALITY_RULES_BY_LANGUAGE.java).toEqual(['forbid-call', 'require-call', 'require-function']);
  });

  it('names mission files after their public class', () => {
    expect(javaClassName('signal-formatter')).toBe('SignalFormatter');
    expect(javaClassName('hello_operator')).toBe('HelloOperator');
    expect(missionFileName('signal-formatter', 'java')).toBe('SignalFormatter.java');
    // the other languages are unchanged
    expect(missionFileName('signal-formatter', 'python')).toBe('signal_formatter.py');
    expect(missionFileName('signal-formatter', 'typescript')).toBe('signal-formatter.ts');
  });
});

describe('Java runtime detection', () => {
  it('reads version, home and the compiler module from real output formats', () => {
    expect(parseJavaProbe(TEMURIN_21.stdout, TEMURIN_21.stderr)).toEqual({
      version: '21.0.5',
      major: 21,
      home: 'C:\\Program Files\\Eclipse Adoptium\\jdk-21.0.5.11-hotspot',
      hasCompiler: true,
    });
    expect(parseJavaProbe(JRE_17.stdout, JRE_17.stderr)).toMatchObject({ major: 17, hasCompiler: false });
    expect(parseJavaProbe(JDK_8.stdout, JDK_8.stderr)).toMatchObject({ major: 8 });
    expect(parseJavaProbe('', 'no java here')).toBeNull();
  });

  it('accepts a JDK 17+, explains a JRE and an old Java, and tries JAVA_HOME after the PATH', async () => {
    const ok = await detectJava(fakeRunner({ java: TEMURIN_21 }), undefined, undefined);
    expect(ok).toMatchObject({ ok: true, runtime: { language: 'java', executable: 'java', version: '21.0.5' } });

    const jre = await detectJava(fakeRunner({ java: JRE_17 }), undefined, undefined);
    expect(jre.ok).toBe(false);
    if (!jre.ok) expect(jre.message).toMatch(/without the compiler/);

    const old = await detectJava(fakeRunner({ java: JDK_8 }), undefined, undefined);
    expect(old).toMatchObject({ ok: false, reason: 'too-old' });

    const home = javaCandidates(undefined, '/opt/jdk-21')[1]!.command;
    const viaHome = await detectJava(fakeRunner({ [home]: TEMURIN_21 }), undefined, '/opt/jdk-21');
    expect(viaHome).toMatchObject({ ok: true, runtime: { source: 'JAVA_HOME' } });

    const none = await detectJava(fakeRunner({}), undefined, undefined);
    expect(none).toMatchObject({ ok: false, reason: 'not-found' });
    const configured = await detectJava(fakeRunner({}), 'C:/nope/java.exe', undefined);
    expect(configured).toMatchObject({ ok: false, reason: 'configured-invalid' });
  });

  it('probes with the minimal environment and a timeout', async () => {
    const runner = fakeRunner({ java: TEMURIN_21 });
    await detectJava(runner, undefined, undefined);
    expect(runner.calls[0]).toMatchObject({ command: 'java', args: ['-XshowSettings:properties', '--list-modules', '-version'], timeoutMs: 15000 });
    expect(Object.keys(runner.calls[0]!.env ?? {})).not.toContain('JAVA_TOOL_OPTIONS');
  });
});

describe('Java executor and previews', () => {
  it('starts the harness in source mode with a bounded JVM', () => {
    const exec = createExecutor('java', { runner: fakeRunner({}), harnessPath: '/ext/runtime/java/AscendHarness.java', tempRoot: '/tmp', timeoutMs: 20000, sandbox: 'process', dockerImage: 'eclipse-temurin:21-jdk' });
    const cmd = (exec as unknown as { hostCommand(r: unknown, s: string, o: string): { command: string; args: string[] } }).hostCommand(
      { language: 'java', executable: '/jdk/bin/java', version: '21', source: 'java' },
      '/run/spec.json',
      '/run/result.json',
    );
    expect(cmd.command).toBe('/jdk/bin/java');
    expect(cmd.args).toEqual([...JAVA_FLAGS, '/ext/runtime/java/AscendHarness.java', '--spec', '/run/spec.json', '--out', '/run/result.json']);
    expect(JAVA_FLAGS).toContain('-Xmx512m');
  });

  it('shows visible tests in Java notation', () => {
    const test = TestCaseSchema.parse({ id: 't', name: 'n', kind: 'call', function: 'format', args: [1250, 'cr', [1, 2]], expected: { total: 'x' } });
    expect(describeTest(test, 'java').preview).toBe('format(1250, "cr", List.of(1, 2)) → Map.of("total", "x")');
    const raises = TestCaseSchema.parse({ id: 'r', name: 'n', kind: 'raises', function: 'parse', args: ['x'], exception: 'NumberFormatException' });
    expect(describeTest(raises, 'java').preview).toBe('parse("x") → throws NumberFormatException');
  });
});

describe('the Java course draft (content/drafts/java-core)', () => {
  it('loads with the real pack loader without content issues', async () => {
    const result = await loadPack(nodeFs(path.join(ROOT, 'content', 'drafts', 'java-core')), 'builtin');
    expect(result.issues.map((i) => `${i.path}: ${i.message}`)).toEqual([]);
    expect(result.pack?.manifest.language).toBe('java');
    expect(result.pack?.lessons.map((l) => l.localId)).toEqual([
      'hello-java',
      'types-and-methods',
      'decisions-and-switch',
      'loops',
      'arrays-and-lists',
      'maps-and-sets',
      'classes-and-objects',
      'records-and-equality',
      'exceptions',
      'optional',
    ]);
    expect(result.pack?.challenges.map((c) => c.localId)).toEqual([
      'echo-protocol',
      'type-scan',
      'signal-label',
      'average-drift',
      'switch-trace',
      'alert-router',
      'access-denied',
      'loop-trace',
      'pulse-counter',
      'list-trace',
      'cargo-crash',
      'crew-roster',
      'collection-scan',
      'object-trace',
      'fuel-cell',
      'cargo-manifest',
      'duplicate-ghosts',
      'finally-trace',
      'power-parse',
      'silent-failure',
      'exception-scan',
      'crew-lookup',
      'iron-colossus',
    ]);
    // every skill node owns at least one item, and the boss node owns the boss
    const nodes = result.pack?.skillTree.nodes.map((n) => n.id) ?? [];
    const owners = new Set([...(result.pack?.lessons ?? []), ...(result.pack?.challenges ?? [])].map((item) => item.skills[0]));
    expect(nodes.filter((n) => !owners.has(n))).toEqual([]);
  });

  it('is not shipped and not loaded until its outputs come from a real JDK run', async () => {
    const ignore = await import('node:fs').then((fs) => fs.promises.readFile(path.join(ROOT, '.vscodeignore'), 'utf8'));
    expect(ignore).toMatch(/^content\/drafts\/\*\*$/m);
    const lesson = await import('node:fs').then((fs) => fs.promises.readFile(path.join(ROOT, 'content', 'drafts', 'java-core', 'modules', '01-iron-boot', 'lessons', 'hello-java.md'), 'utf8'));
    expect(lesson).toContain('?fill');
  });
});
