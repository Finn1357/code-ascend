/** A tiny in-memory content pack for unit tests (independent of the real course content). */
import { loadPack, type FsLike } from '../../src/core/content/packLoader';
import { ContentRegistry } from '../../src/core/content/registry';
import type { CodeChallenge } from '../../src/core/content/schema';
import type { ExecutionOutcome, HarnessResult } from '../../src/core/execution/harnessTypes';

const files: Record<string, string> = {
  'pack.json': JSON.stringify({
    schemaVersion: 1,
    id: 'fx',
    version: '1.0.0',
    title: 'Fixture',
    description: 'Fixture pack',
    language: 'python',
    modules: ['m1', 'm2'],
    skillTree: 'tree.json',
  }),
  'tree.json': JSON.stringify({
    id: 'fx-tree',
    title: 'Fixture Tree',
    nodes: [
      { id: 'fx.basics', title: 'Basics', description: 'd', position: { x: 0, y: 0 } },
      { id: 'fx.loops', title: 'Loops', description: 'd', position: { x: 1, y: 0 }, requires: ['fx.basics'] },
      { id: 'fx.boss', kind: 'boss', title: 'Boss', description: 'd', position: { x: 0, y: 1 }, requires: ['fx.loops'] },
    ],
  }),
  'modules/m1/module.json': JSON.stringify({
    id: 'm1',
    title: 'Module One',
    summary: 's',
    items: ['lesson:intro', 'challenge:fix-it', 'challenge:guess', 'challenge:quiz-one', 'challenge:loop-it'],
    placement: ['challenge:fix-it'],
  }),
  'modules/m1/lessons/intro.md': [
    '---',
    'id: intro',
    'title: Intro',
    'skills: [fx.basics]',
    'minutes: 3',
    'summary: Intro lesson',
    '---',
    '',
    'Hello **world**.',
    '',
    '```python run',
    'print("hi")',
    '```',
    '',
    '```output',
    'hi',
    '```',
    '',
    ':::check',
    '? Pick B',
    '- A',
    '- [x] B',
    '> Because B.',
    ':::',
  ].join('\n'),
  'modules/m1/challenges/fix-it/challenge.json': JSON.stringify({
    id: 'fix-it',
    type: 'fix-bug',
    title: 'Fix It',
    difficulty: 2,
    minutes: 5,
    skills: ['fx.basics'],
    objective: 'o',
    briefing: 'b',
    hints: ['h1', 'h2', 'h3'],
    explanation: 'e',
    starter: 'starter.py',
    solution: 'solution.py',
    bugCount: 2,
    bonus: [{ id: 'short', title: 'Short', xp: 25, rule: { rule: 'max-nesting', max: 1 } }],
    tests: [
      { id: 't1', name: 'one', kind: 'call', function: 'f', args: [1], expected: 2 },
      { id: 't2', name: 'two', kind: 'call', function: 'f', args: [2], expected: 3, hidden: true, hint: 'think' },
    ],
  }),
  'modules/m1/challenges/fix-it/starter.py': 'def f(x):\n    return x\n',
  'modules/m1/challenges/fix-it/solution.py': 'def f(x):\n    return x + 1\n',
  'modules/m1/challenges/guess/challenge.json': JSON.stringify({
    id: 'guess',
    type: 'predict-output',
    title: 'Guess',
    difficulty: 1,
    minutes: 2,
    skills: ['fx.basics'],
    objective: 'o',
    briefing: 'b',
    hints: ['a', 'b', 'c'],
    explanation: 'e',
    snippet: 'snippet.py',
    expected: 'A\nB\n',
  }),
  'modules/m1/challenges/guess/snippet.py': 'print("A")\nprint("B")\n',
  'modules/m1/challenges/quiz-one/challenge.json': JSON.stringify({
    id: 'quiz-one',
    type: 'quiz',
    title: 'Quiz',
    difficulty: 1,
    minutes: 2,
    skills: ['fx.basics'],
    objective: 'o',
    briefing: 'b',
    hints: ['a', 'b', 'c'],
    explanation: 'e',
    questions: [{ id: 'q1', prompt: 'p', options: ['x', 'y'], answer: [1], explanation: 'because' }],
  }),
  'modules/m1/challenges/loop-it/challenge.json': JSON.stringify({
    id: 'loop-it',
    type: 'write-code',
    title: 'Loop It',
    difficulty: 3,
    minutes: 5,
    skills: ['fx.loops'],
    objective: 'o',
    briefing: 'b',
    hints: ['a', 'b', 'c'],
    explanation: 'e',
    starter: 'starter.py',
    solution: 'solution.py',
    tests: [{ id: 't1', name: 'one', kind: 'call', function: 'g', args: [], expected: 1 }],
  }),
  'modules/m1/challenges/loop-it/starter.py': 'def g():\n    pass\n',
  'modules/m1/challenges/loop-it/solution.py': 'def g():\n    return 1\n',
  'modules/m2/module.json': JSON.stringify({ id: 'm2', title: 'Module Two', summary: 's', items: ['challenge:big-boss'] }),
  'modules/m2/challenges/big-boss/challenge.json': JSON.stringify({
    id: 'big-boss',
    type: 'boss',
    title: 'Big Boss',
    difficulty: 4,
    minutes: 30,
    skills: ['fx.boss', 'fx.loops'],
    objective: 'o',
    briefing: 'b',
    hints: ['a', 'b', 'c'],
    explanation: 'e',
    starter: 'starter.py',
    solution: 'solution.py',
    boss: { name: 'BIG', hp: 1000 },
    stages: [
      { id: 's1', title: 'Stage 1', briefing: 'b', weight: 60, bugs: 3 },
      { id: 's2', title: 'Stage 2', briefing: 'b', weight: 40 },
    ],
    tests: [
      { id: 'a', name: 'a', stage: 's1', kind: 'call', function: 'f', args: [], expected: 1 },
      { id: 'b', name: 'b', stage: 's1', kind: 'call', function: 'f', args: [], expected: 1 },
      { id: 'c', name: 'c', stage: 's2', kind: 'call', function: 'f', args: [], expected: 1, hidden: true, hint: 'x' },
    ],
  }),
  'modules/m2/challenges/big-boss/starter.py': 'def f():\n    pass\n',
  'modules/m2/challenges/big-boss/solution.py': 'def f():\n    return 1\n',
};

export function memoryFs(map: Record<string, string>): FsLike {
  return {
    readText: async (p) => {
      const v = map[p];
      if (v === undefined) throw new Error(`ENOENT ${p}`);
      return v;
    },
    exists: async (p) => map[p] !== undefined,
  };
}

export async function fixtureRegistry(overrides: Record<string, string> = {}): Promise<ContentRegistry> {
  const result = await loadPack(memoryFs({ ...files, ...overrides }), 'builtin', 'fx');
  if (!result.pack) throw new Error(JSON.stringify(result.issues));
  return new ContentRegistry([result.pack], result.issues);
}

export const FIXTURE_FILES = files;

/** Builds an ExecutionOutcome as if the harness reported these statuses. */
export function outcome(challenge: CodeChallenge, statuses: Record<string, 'passed' | 'failed' | 'error' | 'timeout'>, extra: Partial<HarnessResult> = {}): ExecutionOutcome {
  const result: HarnessResult = {
    version: 1,
    status: 'ok',
    complete: true,
    tests: challenge.tests.map((t) => ({ id: t.id, status: statuses[t.id] ?? 'failed', call: 'f()', expected: '1', actual: '0', message: 'nope' })),
    quality: challenge.quality.map((q) => ({ rule: q.rule, passed: true, message: 'ok' })),
    bonus: challenge.bonus.map((b) => ({ id: b.id, rule: b.rule.rule, passed: true, message: 'ok' })),
    currentTest: null,
    ...extra,
  };
  return { result, timedOut: false, cancelled: false, truncated: false, durationMs: 12 };
}

export function allPassed(challenge: CodeChallenge): Record<string, 'passed'> {
  return Object.fromEntries(challenge.tests.map((t) => [t.id, 'passed' as const]));
}
