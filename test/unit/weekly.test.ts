/** Weekly Ops (milestone 2.4): calendar, deterministic picks, derived progress, idempotent rewards. */
import { beforeEach, describe, expect, it } from 'vitest';
import { evaluate } from '../../src/core/challenges/evaluator';
import type { ContentRegistry } from '../../src/core/content/registry';
import type { CodeChallenge } from '../../src/core/content/schema';
import { GameService } from '../../src/core/game/gameService';
import { WEEKLY_OBJECTIVES, pickWeekly, weekKey, weekStart, weeklyStatus } from '../../src/core/learning/weekly';
import { totalXp } from '../../src/core/progression/progression';
import { createEmptySave } from '../../src/core/storage/saveData';
import { buildAppState } from '../../src/core/state/views';
import { allPassed, fixtureRegistry, outcome } from '../helpers/fixture';

let registry: ContentRegistry;
let clock: Date;
let game: GameService;

const onboard = () =>
  game.completeOnboarding({
    callsign: 'Ada',
    experience: 'beginner',
    primaryLanguage: 'python',
    goals: [],
    intensity: 'focused',
    interests: [],
    uiLanguage: 'en',
    storyMode: true,
    nexusPersonality: 'operator',
    skipModules: [],
  });
const solve = (id: string) => {
  const c = registry.challenge(`fx:${id}`) as CodeChallenge;
  return game.recordTestRun(c.id, evaluate(c, outcome(c, allPassed(c))));
};

beforeEach(async () => {
  registry = await fixtureRegistry();
  clock = new Date(2026, 10, 25, 10, 0, 0); // Wednesday
  game = new GameService(createEmptySave(), registry, () => clock);
  onboard();
});

describe('calendar', () => {
  it('weeks start on Monday and use ISO week numbers', () => {
    expect(weekStart(new Date(2026, 10, 25)).getDate()).toBe(23);
    expect(weekStart(new Date(2026, 10, 29)).getDate()).toBe(23); // Sunday belongs to the same week
    expect(weekStart(new Date(2026, 10, 30)).getDate()).toBe(30); // Monday starts a new one
    expect(weekKey(new Date(2026, 10, 25))).toBe('2026-W48');
    expect(weekKey(new Date(2027, 0, 1))).toBe('2026-W53'); // Friday 1 Jan 2027 is still in 2026's last ISO week
    expect(weekKey(new Date(2025, 11, 29))).toBe('2026-W01'); // Monday 29 Dec 2025 starts ISO week 1 of 2026
  });
});

describe('picks', () => {
  it('are deterministic per week, limited to objectives the learner can do, at most three', () => {
    const a = pickWeekly(registry, game.snapshot, clock);
    expect(a).toEqual(pickWeekly(registry, game.snapshot, new Date(2026, 10, 27)));
    expect(a.length).toBeLessThanOrEqual(3);
    // a new learner has no scheduled skills and no solved missions → no Memory Sync and no trial objective
    expect(a).not.toContain('memory-sync');
    expect(a).not.toContain('trial');
    for (const id of a) expect(WEEKLY_OBJECTIVES.some((o) => o.id === id)).toBe(true);
  });

  it('stay stable for the whole week once persisted', () => {
    game.settleWeekly();
    const stored = game.snapshot.weekly;
    expect(stored?.week).toBe('2026-W48');
    solve('fix-it');
    game.settleWeekly();
    expect(game.snapshot.weekly).toEqual(stored);
  });
});

describe('progress and rewards', () => {
  it('counts only this week, grants each objective once and a bonus when all are done', () => {
    // Force a known pick so the test does not depend on the week hash.
    game.snapshot.weekly = { week: '2026-W48', objectives: ['missions', 'solo'] };
    clock = new Date(2026, 10, 22, 12); // Sunday of the previous week
    solve('fix-it');
    clock = new Date(2026, 10, 25, 10);
    let status = weeklyStatus(registry, game.snapshot, clock)!;
    expect(status.objectives.map((o) => [o.id, o.progress])).toEqual([
      ['missions', 0],
      ['solo', 0],
    ]);

    solve('loop-it');
    const tx = game.settleWeekly();
    expect(tx.reward.xp.map((x) => x.key)).toEqual(['weekly:2026-W48:solo']);
    status = weeklyStatus(registry, game.snapshot, clock)!;
    expect(status.objectives.find((o) => o.id === 'missions')?.progress).toBe(1);

    game.answerPredict('fx:guess', 'wrong'); // not solved: no progress
    game.answerQuiz('fx:quiz-one', { q1: [1] });
    game.answerPredict('fx:guess', 'A\nB');
    const done = game.settleWeekly();
    expect(done.reward.xp.map((x) => x.key)).toEqual(['weekly:2026-W48:missions', 'weekly:2026-W48:all']);
    expect(done.reward.xpGained).toBe(25 + 50);
    expect(game.snapshot.achievements['weekly-operator']).toBeDefined();

    const xp = totalXp(game.snapshot);
    game.settleWeekly();
    expect(totalXp(game.snapshot)).toBe(xp);
    const view = buildAppState({ registry, data: game.snapshot, now: clock, runtimes: {}, trusted: true, version: 't' }).weekly;
    expect(view).toMatchObject({ allDone: true, bonusEarned: true });
    expect(view?.objectives.every((o) => o.earned)).toBe(true);
  });

  it('starts fresh next week without carrying anything over', () => {
    game.snapshot.weekly = { week: '2026-W48', objectives: ['solo'] };
    solve('fix-it');
    game.settleWeekly();
    clock = new Date(2026, 11, 1, 9); // Tuesday of the next week
    const status = weeklyStatus(registry, game.snapshot, clock)!;
    expect(status.week).toBe('2026-W49');
    expect(status.objectives.every((o) => o.progress === 0)).toBe(true);
  });

  it('is not shown before onboarding', () => {
    const fresh = new GameService(createEmptySave(), registry, () => clock);
    expect(fresh.profileReady).toBe(false);
    expect(buildAppState({ registry, data: fresh.snapshot, now: clock, runtimes: {}, trusted: true, version: 't' }).weekly).toBeNull();
  });
});
