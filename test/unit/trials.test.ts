/** Speed Run / Nightmare trials (milestone 2.3): rules, records, anti-farming and sanitised views. */
import { beforeEach, describe, expect, it } from 'vitest';
import { concealForNightmare, evaluate, toRunView } from '../../src/core/challenges/evaluator';
import type { ContentRegistry } from '../../src/core/content/registry';
import type { CodeChallenge } from '../../src/core/content/schema';
import { GameError, GameService } from '../../src/core/game/gameService';
import { trialBlocker } from '../../src/core/modes/modes';
import { totalXp } from '../../src/core/progression/progression';
import { createEmptySave, migrateSave } from '../../src/core/storage/saveData';
import { buildAppState, buildChallengeView } from '../../src/core/state/views';
import { allPassed, fixtureRegistry, outcome } from '../helpers/fixture';

let registry: ContentRegistry;
let clock: Date;
let game: GameService;

const code = (id: string) => registry.challenge(`fx:${id}`) as CodeChallenge;
const later = (ms: number) => {
  clock = new Date(clock.getTime() + ms);
};
const solve = (id: string) => {
  const c = code(id);
  return game.recordTestRun(c.id, evaluate(c, outcome(c, allPassed(c))));
};
const fail = (id: string) => {
  const c = code(id);
  return game.recordTestRun(c.id, evaluate(c, outcome(c, {})));
};
const appState = () => buildAppState({ registry, data: game.snapshot, now: clock, runtimes: {}, trusted: true, version: 'test' });

beforeEach(async () => {
  registry = await fixtureRegistry();
  clock = new Date(2026, 10, 28, 10, 0, 0);
  game = new GameService(createEmptySave(), registry, () => clock);
});

describe('trial eligibility', () => {
  it('needs a solved code mission; Nightmare also needs difficulty 3+ or a boss', () => {
    expect(trialBlocker(code('fix-it'), game.snapshot, 'speedrun')).toMatch(/Solve this mission once/);
    expect(() => game.startTrial('speedrun', 'fx:fix-it')).toThrow(GameError);
    solve('fix-it');
    expect(trialBlocker(code('fix-it'), game.snapshot, 'speedrun')).toBeNull();
    // fix-it is difficulty 2
    expect(trialBlocker(code('fix-it'), game.snapshot, 'nightmare')).toMatch(/difficulty 3/);
    expect(trialBlocker(registry.challenge('fx:guess')!, game.snapshot, 'speedrun')).toMatch(/code missions only/);
    solve('loop-it');
    expect(trialBlocker(code('loop-it'), game.snapshot, 'nightmare')).toBeNull();
  });
});

describe('speed run', () => {
  it('measures from start to the solving run, keeps the best time and grants XP only once', () => {
    solve('fix-it');
    const xpAfterSolve = totalXp(game.snapshot);

    game.startTrial('speedrun', 'fx:fix-it');
    later(30_000);
    expect(fail('fix-it').result.trial).toMatchObject({ mode: 'speedrun', completed: false, runs: 1 });
    later(60_000);
    const first = solve('fix-it');
    expect(first.result.trial).toMatchObject({ mode: 'speedrun', completed: true, runs: 2, elapsedMs: 90_000, bestMs: 90_000, first: true, newBest: false });
    expect(first.reward.xp.map((x) => x.key)).toEqual(['speedrun:fx:fix-it']);
    expect(game.snapshot.activeTrial).toBeUndefined();
    expect(game.snapshot.achievements['overclocked']).toBeDefined();

    game.startTrial('speedrun', 'fx:fix-it');
    later(120_000);
    const slower = solve('fix-it');
    expect(slower.result.trial).toMatchObject({ completed: true, elapsedMs: 120_000, bestMs: 90_000, previousBestMs: 90_000, newBest: false, first: false });
    expect(slower.reward.xpGained).toBe(0);

    game.startTrial('speedrun', 'fx:fix-it');
    later(45_000);
    const record = solve('fix-it');
    expect(record.result.trial).toMatchObject({ elapsedMs: 45_000, bestMs: 45_000, previousBestMs: 90_000, newBest: true });
    expect(record.reward.xpGained).toBe(0);
    expect(game.snapshot.trials['fx:fix-it']?.speedrun).toMatchObject({ bestMs: 45_000, firstMs: 90_000, lastMs: 45_000, runs: 3, improvements: 1 });
    expect(game.snapshot.achievements['new-record']).toBeDefined();
    expect(totalXp(game.snapshot)).toBe(xpAfterSolve + 15);
  });

  it('switches hints and the solution off while running and hides them from the mission view', () => {
    solve('fix-it');
    game.startTrial('speedrun', 'fx:fix-it');
    expect(() => game.useHint('fx:fix-it')).toThrow(/switched off during a trial/);
    expect(() => game.revealSolution('fx:fix-it')).toThrow(/switched off during a trial/);
    const view = buildChallengeView(registry, game.snapshot, code('fix-it'), { now: clock });
    expect(view.solution).toBeUndefined();
    expect(view.explanation).toBeUndefined();
    expect(view.hints).toEqual({ total: 0, revealed: [] });
    expect(view.trials?.active).toMatchObject({ mode: 'speedrun', runs: 0 });
    expect(appState().activeTrial).toMatchObject({ mode: 'speedrun', challengeId: 'fx:fix-it' });

    game.abandonTrial();
    const after = buildChallengeView(registry, game.snapshot, code('fix-it'), { now: clock });
    expect(after.solution).toBeDefined();
    expect(after.trials?.active).toBeUndefined();
    expect(appState().activeTrial).toBeNull();
  });

  it('only finishes the trial of its own mission', () => {
    solve('fix-it');
    solve('loop-it');
    game.startTrial('speedrun', 'fx:fix-it');
    expect(solve('loop-it').result.trial).toBeUndefined();
    expect(game.snapshot.activeTrial?.challengeId).toBe('fx:fix-it');
  });
});

describe('nightmare', () => {
  it('grants XP on the first clear, tracks the fewest runs and hides every test detail', () => {
    solve('loop-it');
    game.startTrial('nightmare', 'fx:loop-it');
    const view = buildChallengeView(registry, game.snapshot, code('loop-it'), { now: clock });
    expect(view.tests).toEqual([{ id: 't1', name: 'Check 1', hidden: true }]);
    expect(view.examples).toEqual([]);

    fail('loop-it');
    const clear = solve('loop-it');
    expect(clear.result.trial).toMatchObject({ mode: 'nightmare', completed: true, runs: 2, first: true });
    expect(clear.reward.xp.map((x) => x.key)).toEqual(['nightmare:fx:loop-it']);
    expect(game.snapshot.achievements['nightmare-walker']).toBeDefined();

    game.startTrial('nightmare', 'fx:loop-it');
    const again = solve('loop-it');
    expect(again.result.trial).toMatchObject({ runs: 1, first: false, newBest: true });
    expect(again.reward.xpGained).toBe(0);
    expect(game.snapshot.trials['fx:loop-it']?.nightmare).toMatchObject({ clears: 2, bestRuns: 1 });
  });

  it('conceals names, values and runtime-error lines but keeps the pass count', () => {
    const c = code('fix-it');
    const evaluation = evaluate(c, outcome(c, { t1: 'passed', t2: 'error' }));
    const concealed = concealForNightmare({ ...evaluation, errorLine: 3, errorMessage: 'boom' });
    expect(concealed.passed).toBe(1);
    expect(concealed.tests.map((t) => t.name)).toEqual(['Check 1', 'Check 2']);
    expect(concealed.errorLine).toBeUndefined();
    const view = toRunView(concealed, false);
    for (const t of view.tests) {
      expect(t).not.toHaveProperty('call');
      expect(t).not.toHaveProperty('expected');
      expect(t).not.toHaveProperty('actual');
      expect(t).not.toHaveProperty('hint');
      expect(t.hidden).toBe(true);
    }
  });
});

describe('modes overview', () => {
  it('lists playable trials, locked counts, collections and the planned mode', () => {
    let modes = appState().modes;
    const speed = modes.find((m) => m.id === 'speedrun')!;
    expect(speed.entries).toEqual([]);
    expect(speed.lockedCount).toBe(3); // fix-it, loop-it, big-boss
    expect(modes.find((m) => m.id === 'nightmare')!.lockedCount).toBe(2); // loop-it (T3), big-boss
    expect(modes.find((m) => m.id === 'broken-system')!.kind).toBe('collection');
    solve('fix-it');
    modes = appState().modes;
    expect(modes.find((m) => m.id === 'speedrun')!.entries.map((e) => e.challengeId)).toEqual(['fx:fix-it']);
  });

  it('old saves without trial data still load', () => {
    const raw = JSON.parse(JSON.stringify(createEmptySave())) as Record<string, unknown>;
    delete raw.trials;
    delete raw.activeTrial;
    expect(migrateSave(raw).trials).toEqual({});
  });
});
