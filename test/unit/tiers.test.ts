/** Project tiers (milestone 2.6 part 2): content contract, hints, reveal and XP really differ per tier. */
import { describe, expect, it } from 'vitest';
import { TIER_RULES, maxHintsFor, revealAllowed, tierIssues } from '../../src/core/challenges/tiers';
import type { CodeChallenge, TestCase } from '../../src/core/content/schema';
import { GameError, GameService } from '../../src/core/game/gameService';
import { baseXpFor, XP } from '../../src/core/progression/progression';
import { createEmptySave } from '../../src/core/storage/saveData';
import { loadPacksFromDirectory } from '../../src/core/content/nodeFs';
import { PACKS } from '../helpers/python';

const test = (id: string, stage: string, hidden: boolean): TestCase =>
  ({ id, name: id, hidden, stage, kind: 'call', function: 'f', args: [], kwargs: {}, expected: 1, compare: 'exact' }) as TestCase;

function project(over: Partial<CodeChallenge>): CodeChallenge {
  return {
    type: 'project',
    tier: 'guided',
    hints: ['a', 'b', 'c'],
    stages: [
      { id: 's1', title: 'S1', briefing: 'b', weight: 1, bugs: 0 },
      { id: 's2', title: 'S2', briefing: 'b', weight: 1, bugs: 0 },
      { id: 's3', title: 'S3', briefing: 'b', weight: 1, bugs: 0 },
    ],
    sequential: true,
    tests: [test('a', 's1', false), test('b', 's2', false), test('c', 's3', false), test('d', 's3', true)],
    starterCode: '# build it\n',
    extraFiles: [],
    ...over,
  } as CodeChallenge;
}

describe('tier contracts', () => {
  it('accepts a well-formed guided project and rejects a milestone without visible tests', () => {
    expect(tierIssues(project({}))).toEqual([]);
    expect(tierIssues(project({ tests: [test('a', 's1', false), test('b', 's2', true), test('c', 's3', false)] }))).toContain('guided milestone "s2" needs a visible test');
  });

  it('semi-guided needs hidden tests and fewer hints', () => {
    const issues = tierIssues(project({ tier: 'semi-guided' }));
    expect(issues.some((i) => i.includes('at most 2 hint'))).toBe(true);
    expect(issues.some((i) => i.includes('40 % hidden'))).toBe(true);
  });

  it('independent projects start without code and without hints', () => {
    const issues = tierIssues(project({ tier: 'independent', starterCode: 'def build():\n    pass\n' }));
    expect(issues).toContain('independent projects start without code — the starter may only contain comments');
    expect(issues.some((i) => i.includes('at most 0 hint'))).toBe(true);
  });

  it('capstones are multi-file, sequential and have three milestones', () => {
    const issues = tierIssues(project({ tier: 'capstone', hints: ['nudge'], sequential: false, stages: [], tests: [test('a', 's1', true)] }));
    expect(issues).toEqual(expect.arrayContaining(['capstone projects need at least 3 milestones', 'capstone projects are sequential', 'capstone projects consist of several files']));
  });

  it('projects must declare a tier, other missions must not', () => {
    expect(tierIssues(project({ tier: undefined }))).toEqual(['projects need a "tier" (guided, semi-guided, independent or capstone)']);
    expect(tierIssues({ ...project({}), type: 'write-code' } as CodeChallenge)).toEqual(['"tier" is only used by projects']);
  });
});

describe('tier effects', () => {
  it('scales XP with the expected independence', () => {
    expect(baseXpFor(project({}))).toBe(XP.project);
    expect(baseXpFor(project({ tier: 'capstone' }))).toBe(Math.round((XP.project * TIER_RULES.capstone.xpFactor) / 5) * 5);
    expect(baseXpFor(project({ tier: 'independent' }))).toBeGreaterThan(baseXpFor(project({ tier: 'semi-guided' })));
  });

  it('caps hints and blocks the reveal where the tier says so', () => {
    expect(maxHintsFor(project({ tier: 'capstone', hints: ['a', 'b', 'c'] }))).toBe(1);
    expect(revealAllowed(project({ tier: 'guided' }))).toBe(true);
    expect(revealAllowed(project({ tier: 'semi-guided' }))).toBe(false);
    expect(revealAllowed({ type: 'fix-bug', hints: [] } as unknown as CodeChallenge)).toBe(true);
  });

  it('the game refuses a reveal on a real capstone and gives one nudge at most', async () => {
    const registry = await loadPacksFromDirectory(PACKS, 'builtin');
    const capstone = registry.allChallenges().find((c) => c.type === 'project' && c.tier === 'capstone');
    expect(capstone, 'a capstone project is installed').toBeDefined();
    const id = capstone!.id;
    const game = new GameService(createEmptySave(), registry);
    game.snapshot.challenges[id] = { runs: 3, failedRunsBeforeSolve: 3, hintsUsed: 0, revealed: false, bestPassed: 0, totalTests: 1, stagesCleared: [], bonuses: [], answerAttempts: 0 };
    expect(() => game.revealSolution(id)).toThrow(GameError);
    expect(game.useHint(id).result.revealed).toHaveLength(1);
    expect(game.useHint(id).result.revealed).toHaveLength(1); // still one: the tier allows a single nudge
  });
});
