/**
 * Standalone project export (ADR 0011): the generated project is a real project. Every built-in
 * project is exported and its generated tests are run with the ecosystem's own test runner —
 * the reference solution must pass, the starter must fail.
 */
import { spawnSync } from 'node:child_process';
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eraseTypeScript, typescriptVersion } from '../../../src/core/analysis/typescript';
import { missionFileName } from '../../../src/core/content/languages';
import { loadPacksFromDirectory } from '../../../src/core/content/nodeFs';
import { isCodeChallenge, type CodeChallenge } from '../../../src/core/content/schema';
import { buildStandaloneProject, literal, mainExports } from '../../../src/core/export/standalone';
import { findNode } from '../../helpers/node';
import { PACKS, findPython, tempDir } from '../../helpers/python';

const registry = await loadPacksFromDirectory(PACKS, 'builtin');
const projects = registry
  .allChallenges()
  .filter(isCodeChallenge)
  .filter((c) => c.type === 'project');
const node = await findNode();
const python = await findPython();
const nodeMajorMinor = node ? node.version.split('.').map(Number) : [0, 0];
const nodeRunsTs = (nodeMajorMinor[0] ?? 0) > 22 || ((nodeMajorMinor[0] ?? 0) === 22 && (nodeMajorMinor[1] ?? 0) >= 18);

let dir = '';
beforeAll(async () => {
  dir = await tempDir('export');
});
afterAll(async () => {
  if (dir) await fsp.rm(dir, { recursive: true, force: true });
});

const erase = (code: string) => {
  const e = eraseTypeScript(code);
  return 'js' in e ? e.js : null;
};

function exportOf(challenge: CodeChallenge, variant: 'solution' | 'starter') {
  const files = [
    { name: missionFileName(challenge.localId, challenge.language), code: variant === 'solution' ? challenge.solutionCode : challenge.starterCode },
    ...challenge.extraFiles.map((f) => ({ name: f.name, code: variant === 'solution' ? f.solutionCode : f.starterCode })),
  ];
  return buildStandaloneProject({ challenge, files, exportedNames: mainExports(challenge.language, files[0]!.code, erase), typescriptVersion });
}

async function writeProject(challenge: CodeChallenge, variant: 'solution' | 'starter'): Promise<{ folder: string; warnings: string[] }> {
  const project = exportOf(challenge, variant);
  const folder = path.join(dir, `${challenge.packId}-${challenge.localId}-${variant}`);
  await fsp.mkdir(folder, { recursive: true });
  for (const f of project.files) await fsp.writeFile(path.join(folder, f.path), f.content, 'utf8');
  return { folder, warnings: project.warnings };
}

function runTests(challenge: CodeChallenge, folder: string) {
  const project = exportOf(challenge, 'solution');
  if (challenge.language === 'python') {
    return spawnSync(python!.executable, ['-m', 'unittest', '-v'], { cwd: folder, encoding: 'utf8', timeout: 60000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  }
  const testFile = project.files.find((f) => /\.test\.[jt]s$/.test(f.path))!.path;
  return spawnSync(node!.executable, ['--test', testFile], { cwd: folder, encoding: 'utf8', timeout: 60000, env: { ...process.env, ...node!.env } });
}

const canRun = (c: CodeChallenge) => (c.language === 'python' ? python !== null : node !== null && (c.language === 'javascript' || nodeRunsTs));

describe('built-in projects export as runnable standalone projects', () => {
  it('there is a project in every language', () => {
    expect(new Set(projects.map((p) => p.language))).toEqual(new Set(['python', 'javascript', 'typescript']));
  });

  it.each(projects.map((c) => [c.id, c] as const))('%s: generated tests pass on the reference solution and fail on the starter', async (_id, challenge) => {
    if (!canRun(challenge)) return;
    const solved = await writeProject(challenge, 'solution');
    expect(solved.warnings).toEqual([]);
    const pass = runTests(challenge, solved.folder);
    expect(pass.status, `${pass.stdout}\n${pass.stderr}`).toBe(0);
    // the runner really ran every test
    const count = challenge.tests.length;
    if (challenge.language === 'python') expect(pass.stderr).toMatch(new RegExp(`Ran ${count} tests?`));
    else expect(pass.stdout).toMatch(new RegExp(`(#|ℹ) pass ${count}\\b`)); // TAP or spec reporter

    const starter = await writeProject(challenge, 'starter');
    const fail = runTests(challenge, starter.folder);
    expect(fail.status).not.toBe(0);
  }, 120000);
});

describe('project files', () => {
  const byLanguage = (language: string) => projects.find((p) => p.language === language)!;

  it('JavaScript: ES module package with node --test and the main exports imported', () => {
    const project = exportOf(byLanguage('javascript'), 'solution');
    const pkg = JSON.parse(project.files.find((f) => f.path === 'package.json')!.content);
    expect(pkg.type).toBe('module');
    expect(pkg.scripts.test).toMatch(/^node --test .+\.test\.js$/);
    expect(pkg.dependencies).toBeUndefined();
    const test = project.files.find((f) => f.path.endsWith('.test.js'))!.content;
    expect(test).toMatch(/import \{ [^}]*analyze[^}]* \} from '\.\/signal-archive\.js';/);
    expect(test).toContain("import { test } from 'node:test';");
  });

  it('TypeScript: tsconfig for the optional type check, tests excluded from it, compiler pinned', () => {
    const project = exportOf(byLanguage('typescript'), 'solution');
    const pkg = JSON.parse(project.files.find((f) => f.path === 'package.json')!.content);
    expect(pkg.engines.node).toBe('>=22.18');
    expect(pkg.devDependencies.typescript).toBe(`~${typescriptVersion}`);
    const tsconfig = JSON.parse(project.files.find((f) => f.path === 'tsconfig.json')!.content);
    expect(tsconfig.compilerOptions).toMatchObject({ strict: true, verbatimModuleSyntax: true, erasableSyntaxOnly: true, noEmit: true });
    expect(tsconfig.exclude).toEqual(['*.test.ts']);
    expect(project.files.map((f) => f.path)).toEqual(expect.arrayContaining(['dispatch-board.ts', 'types.ts', 'validate.ts', 'dispatch-board.test.ts', 'README.md', '.gitignore']));
  });

  it('Python: unittest file next to the module, README with the commands', () => {
    const project = exportOf(byLanguage('python'), 'solution');
    const test = project.files.find((f) => f.path.startsWith('test_'))!;
    expect(test.path).toBe('test_neon_market.py');
    expect(test.content).toContain('from neon_market import *');
    expect(test.content).toContain('with self.raises("ValueError"):');
    const readme = project.files.find((f) => f.path === 'README.md')!.content;
    expect(readme).toContain('python -m unittest -v');
    expect(readme).toContain('Choose a license');
  });

  it('warns about imports Node cannot resolve and functions the tests cannot import', () => {
    const challenge = byLanguage('javascript');
    const files = [
      { name: 'signal-archive.js', code: "import { parseLog } from './parser';\nfunction analyze() {}\n" },
      { name: 'parser.js', code: 'export function parseLog() {}\n' },
    ];
    const project = buildStandaloneProject({ challenge, files, exportedNames: mainExports('javascript', files[0]!.code) });
    expect(project.warnings.join('\n')).toMatch(/'\.\/parser' without a file extension/);
    expect(project.warnings.join('\n')).toMatch(/exports nothing/);
  });
});

describe('literals', () => {
  it('writes JSON values as JavaScript and Python literals', () => {
    const value = { a: [1, true, null], 'b-c': 'x"y', __proto__x: 0 };
    expect(literal(value, 'js')).toBe('{ a: [1, true, null], "b-c": "x\\"y", __proto__x: 0 }');
    expect(literal(value, 'py')).toBe('{"a": [1, True, None], "b-c": "x\\"y", "__proto__x": 0}');
    expect(literal(JSON.parse('{"__proto__": 1}'), 'js')).toBe('{ ["__proto__"]: 1 }');
  });

  it('spreads long values over several lines', () => {
    const long = Array.from({ length: 12 }, (_, i) => ({ id: `item-${i}`, value: i }));
    const out = literal(long, 'js');
    expect(out.split('\n').length).toBe(14);
    // still a valid literal that round-trips
    expect(new Function(`return ${out};`)()).toEqual(long);
  });
});
