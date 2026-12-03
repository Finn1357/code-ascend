/**
 * Content verification by REAL execution, for every language pack:
 * - every reference solution passes all tests and quality rules (and earns every bonus)
 * - every starter fails (unless starterMustFail is false)
 * - every predict-the-output snippet prints exactly the stored expected output
 * - every runnable lesson block runs without error and matches its ```output block
 */
import path from 'node:path';
import { promises as fsp } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { typeCheck } from '../../src/core/analysis/typescript';
import { evaluate } from '../../src/core/challenges/evaluator';
import { LANGUAGE_INFO, languageForFence, type LanguageId } from '../../src/core/content/languages';
import { loadPacksFromDirectory } from '../../src/core/content/nodeFs';
import { isCodeChallenge, isReviewChallenge, type CodeChallenge, type ReviewChallenge } from '../../src/core/content/schema';
import { mutationInputFor, type CodeExecutor } from '../../src/core/execution/harnessExecutor';
import type { RuntimeInfo } from '../../src/core/execution/runtimeInfo';
import { normalizeOutput } from '../../src/core/game/gameService';
import { findNode, nodeExecutor, typescriptExecutor } from '../helpers/node';
import { findJava, javaExecutor } from '../helpers/java';
import { CONTENT_ROOT, PACKS, executor as pythonExecutor, findPython, tempDir } from '../helpers/python';

const registry = await loadPacksFromDirectory(CONTENT_ROOT, 'builtin');
const node = await findNode();
const runtimes: Record<LanguageId, RuntimeInfo | null> = { python: await findPython(), javascript: node, typescript: node && { ...node, language: 'typescript' }, java: await findJava() };
let dir = '';

beforeAll(async () => {
  dir = await tempDir('content');
});
afterAll(async () => {
  if (dir) await fsp.rm(dir, { recursive: true, force: true });
});

function executorFor(language: LanguageId): CodeExecutor {
  const root = path.join(dir, 'runs');
  if (language === 'python') return pythonExecutor(root);
  if (language === 'java') return javaExecutor(root);
  return language === 'typescript' ? typescriptExecutor(root) : nodeExecutor(root);
}

async function writeFile(name: string, code: string, language: LanguageId): Promise<string> {
  const sub = path.join(dir, name.replace(/[^a-z0-9_-]/gi, '_'));
  await fsp.mkdir(sub, { recursive: true });
  const file = path.join(sub, `solution${LANGUAGE_INFO[language].extension}`);
  await fsp.writeFile(file, code, 'utf8');
  return file;
}

async function runChallenge(challenge: CodeChallenge, code: string, tag: string) {
  const file = await writeFile(`${challenge.packId}-${challenge.localId}-${tag}`, code, challenge.language);
  // multi-file missions: the other files of the same variant sit next to the main file
  for (const extra of challenge.extraFiles ?? []) {
    await fsp.writeFile(path.join(path.dirname(file), extra.name), tag === 'starter' ? extra.starterCode : extra.solutionCode, 'utf8');
  }
  const outcome = await executorFor(challenge.language).runTests(runtimes[challenge.language]!, {
    solutionPath: file,
    tests: challenge.tests,
    quality: challenge.quality,
    bonus: challenge.bonus,
    ...(challenge.mutation ? { mutation: mutationInputFor(challenge)! } : {}),
  });
  return evaluate(challenge, outcome);
}

const available = (language: LanguageId) => runtimes[language] !== null;

// `npm run drafts:test` verifies content/drafts: a draft is only verified by real runs, so a missing runtime is a failure there
describe.runIf(CONTENT_ROOT !== PACKS)('draft verification', () => {
  it('finds the drafts and a runtime for every draft language', () => {
    expect(registry.issues.map((i) => `${i.packId}/${i.path}: ${i.message}`)).toEqual([]);
    expect(registry.packs.length).toBeGreaterThan(0);
    expect(registry.packs.map((p) => p.manifest.language).filter((l) => !available(l))).toEqual([]);
  });
});
const code = registry.allChallenges().filter(isCodeChallenge).filter((c) => available(c.language));

describe('reference solutions pass', () => {
  it.each(code.map((c) => [c.id, c] as const))('%s', async (_id, challenge) => {
    const evaluation = await runChallenge(challenge, challenge.solutionCode, 'solution');
    const failing = evaluation.tests.filter((t) => t.status !== 'passed').map((t) => `${t.id}: ${t.status} ${t.message ?? ''} ${t.error?.traceback ?? ''}`);
    const quality = evaluation.quality.filter((q) => !q.passed).map((q) => q.message);
    expect({ status: evaluation.status, failing, quality, syntax: evaluation.syntax }).toEqual({ status: 'passed', failing: [], quality: [], syntax: undefined });
    for (const bonus of evaluation.bonuses) expect(bonus.passed, `reference solution should achieve bonus ${bonus.id}`).toBe(true);
  });
});

describe('starters do not pass', () => {
  it.each(code.filter((c) => c.starterMustFail).map((c) => [c.id, c] as const))('%s', async (_id, challenge) => {
    const evaluation = await runChallenge(challenge, challenge.starterCode, 'starter');
    expect(evaluation.solved).toBe(false);
    expect(evaluation.status).not.toBe('syntax-error');
  });
});

/** Review missions reuse the test pipeline: the snippet plays the starter, the fixed version the solution. */
function proofTarget(c: ReviewChallenge): CodeChallenge {
  return { ...c, type: 'fix-bug', quality: [], bonus: [], stages: [], sequential: false, examples: [], bugCount: 0, starterMustFail: true, starterFile: c.snippetFile, starterCode: c.snippetCode, solutionCode: c.fixedCode, extraFiles: [] } as unknown as CodeChallenge;
}

const reviews = registry.allChallenges().filter(isReviewChallenge).filter((c) => available(c.language));

describe('review findings are proven by real execution', () => {
  it.each(reviews.map((c) => [c.id, c] as const))('%s: the fixed version passes every proof test', async (_id, c) => {
    const evaluation = await runChallenge(proofTarget(c), c.fixedCode, 'fixed');
    const failing = evaluation.tests.filter((t) => t.status !== 'passed').map((t) => `${t.id}: ${t.status} ${t.message ?? ''} ${t.error?.traceback ?? ''}`);
    const quality = evaluation.quality.filter((q) => !q.passed).map((q) => q.message);
    expect({ status: evaluation.status, failing, quality }).toEqual({ status: 'passed', failing: [], quality: [] });
  });
  it.each(reviews.map((c) => [c.id, c] as const))('%s: the reviewed snippet fails a proof test (and compiles)', async (_id, c) => {
    const evaluation = await runChallenge(proofTarget(c), c.snippetCode, 'snippet');
    expect(evaluation.status).not.toBe('syntax-error');
    // the failure must come from behaviour, not from a type error or a quality rule
    expect(evaluation.quality.filter((q) => !q.passed).map((q) => q.message)).toEqual([]);
    expect(evaluation.tests.some((t) => t.status !== 'passed')).toBe(true);
  });
});

describe('detective evidence is the real output of the snippet', () => {
  const cases = reviews.filter((c) => c.type === 'debug-detective');
  it.each(cases.map((c) => [c.id, c] as const))('%s', async (_id, c) => {
    const file = await writeFile(`${c.packId}-${c.localId}-evidence`, c.snippetCode, c.language);
    const outcome = await executorFor(c.language).runProgram(runtimes[c.language]!, file, c.evidence?.stdin);
    expect(outcome.result?.syntax ?? null).toBeNull();
    const run = outcome.result?.run;
    expect(normalizeOutput(run?.stdout ?? '')).toBe(normalizeOutput(c.evidence?.stdout ?? ''));
    expect(run?.error ? `${run.error.type}: ${run.error.message}` : undefined).toBe(c.evidence?.error);
  });
});

describe('predict-the-output snippets match real execution', () => {
  const predicts = registry.allChallenges().filter((c) => c.type === 'predict-output' && available(c.language));
  it.each(predicts.map((c) => [c.id, c] as const))('%s', async (_id, challenge) => {
    if (challenge.type !== 'predict-output') return;
    const file = await writeFile(`${challenge.packId}-${challenge.localId}-snippet`, challenge.snippetCode, challenge.language);
    const outcome = await executorFor(challenge.language).runProgram(runtimes[challenge.language]!, file, undefined);
    expect(outcome.result?.syntax ?? null).toBeNull();
    expect(outcome.result?.run?.error ?? null).toBeNull();
    expect(normalizeOutput(outcome.result?.run?.stdout ?? '')).toBe(normalizeOutput(challenge.expected));
  });
});

describe('TypeScript examples shown as correct code have no type errors', () => {
  const sources = [
    ...registry
      .allLessons()
      .filter((l) => l.language === 'typescript')
      .flatMap((l) => l.blocks.flatMap((b) => (b.type === 'code' && b.runnable ? [[`${l.localId}#${b.id}`, b.code] as const] : []))),
    ...registry.allChallenges().flatMap((c) => (c.language === 'typescript' && c.type === 'predict-output' ? [[`${c.localId} snippet`, c.snippetCode] as const] : [])),
  ];
  it.each(sources)('%s', (_name, source) => {
    expect(typeCheck(source).errors.map((e) => `line ${e.line}: TS${e.code} ${e.message}`)).toEqual([]);
  });
});

describe('lesson code blocks run and match their output', () => {
  const blocks = registry.allLessons().flatMap((lesson) =>
    lesson.blocks.flatMap((b) => {
      if (b.type !== 'code' || !b.runnable) return [];
      const language = languageForFence(b.language);
      return language && available(language) ? [[`${lesson.packId}:${lesson.localId}#${b.id}`, b, language] as const] : [];
    }),
  );
  it.each(blocks)('%s', async (name, block, language) => {
    if (block.type !== 'code') return;
    const file = await writeFile(name, block.code, language);
    const outcome = await executorFor(language).runProgram(runtimes[language]!, file, undefined);
    expect(outcome.result?.syntax ?? null).toBeNull();
    expect(outcome.result?.run?.error ?? null).toBeNull();
    if (block.expectedOutput !== undefined) {
      expect(normalizeOutput(outcome.result?.run?.stdout ?? '')).toBe(normalizeOutput(block.expectedOutput));
    }
  });
});
