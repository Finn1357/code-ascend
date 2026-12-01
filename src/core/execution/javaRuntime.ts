/**
 * Java runtime detection (Phase 4, ADR 0014).
 * Order: configured `codeAscend.execution.javaPath` → `java` on the PATH → `$JAVA_HOME/bin/java`.
 * Missions need a **JDK** (not only a JRE): the harness compiles learner code in memory with the
 * `jdk.compiler` module, and runs itself in single-file source mode. Java 17 (LTS) or newer.
 */
import os from 'node:os';
import path from 'node:path';
import { minimalEnv, type ProcessRunner } from './processRunner';
import type { DetectResult, RuntimeInfo } from './runtimeInfo';

export const MIN_JAVA = 17;

export interface JavaProbe {
  version: string;
  major: number;
  home: string;
  hasCompiler: boolean;
}

/** Parses `java -XshowSettings:properties --list-modules -version` output (properties go to stderr, modules to stdout). */
export function parseJavaProbe(stdout: string, stderr: string): JavaProbe | null {
  const text = `${stderr}\n${stdout}`;
  const version = /^\s*java\.version = (\S+)/m.exec(text)?.[1];
  const home = /^\s*java\.home = (.+?)\s*$/m.exec(text)?.[1] ?? '';
  if (!version) return null;
  // "1.8.0_392" → 8, "17.0.9" → 17, "21" → 21, "22-ea" → 22
  const parts = version.split(/[._-]/).map((p) => Number.parseInt(p, 10));
  const major = parts[0] === 1 ? (parts[1] ?? 0) : (parts[0] ?? 0);
  return { version, major, home, hasCompiler: /^jdk\.compiler@/m.test(text) };
}

export function javaCandidates(configured?: string, javaHome = process.env.JAVA_HOME): { command: string; label: string }[] {
  if (configured && configured.trim()) return [{ command: configured.trim(), label: configured.trim() }];
  const out = [{ command: 'java', label: 'java' }];
  if (javaHome && javaHome.trim()) out.push({ command: path.join(javaHome.trim(), 'bin', process.platform === 'win32' ? 'java.exe' : 'java'), label: 'JAVA_HOME' });
  return out;
}

export async function detectJava(runner: ProcessRunner, configured?: string, javaHome = process.env.JAVA_HOME): Promise<DetectResult> {
  let problem: { reason: 'too-old' | 'not-found'; message: string } | undefined;
  for (const candidate of javaCandidates(configured, javaHome)) {
    const result = await runner.run({
      command: candidate.command,
      args: ['-XshowSettings:properties', '--list-modules', '-version'],
      cwd: os.tmpdir(),
      timeoutMs: 15000,
      maxOutputBytes: 262_144,
      env: minimalEnv(),
    });
    if (result.spawnError || result.exitCode !== 0) continue;
    const probe = parseJavaProbe(result.stdout, result.stderr);
    if (!probe) continue;
    if (probe.major < MIN_JAVA) {
      problem = { reason: 'too-old', message: `Java ${probe.version} was found, but missions need Java ${MIN_JAVA} or newer (a JDK, for example Eclipse Temurin 21).` };
      continue;
    }
    if (!probe.hasCompiler) {
      problem = {
        reason: 'not-found',
        message: `Java ${probe.version} was found, but it is a runtime without the compiler. Install a JDK (for example Eclipse Temurin 21) or point codeAscend.execution.javaPath to a JDK's java.`,
      };
      continue;
    }
    const runtime: RuntimeInfo = { language: 'java', executable: candidate.command, version: probe.version, source: candidate.label };
    return { ok: true, runtime };
  }
  if (problem) return { ok: false, ...problem };
  if (configured && configured.trim()) {
    return { ok: false, reason: 'configured-invalid', message: `The configured Java "${configured}" could not be started or is not a JDK ${MIN_JAVA}+.` };
  }
  return { ok: false, reason: 'not-found', message: `No Java Development Kit found. Install a JDK ${MIN_JAVA} or newer (for example Eclipse Temurin 21) or set codeAscend.execution.javaPath.` };
}
