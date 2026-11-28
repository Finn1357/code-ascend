/** Statistics (milestone 2.5): active-time estimate, level-up history, derived insights. */
import { beforeEach, describe, expect, it } from 'vitest';
import { evaluate } from '../../src/core/challenges/evaluator';
import type { ContentRegistry } from '../../src/core/content/registry';
import type { CodeChallenge } from '../../src/core/content/schema';
import { GameService } from '../../src/core/game/gameService';
import { COMPETENCE, recordEvidence } from '../../src/core/learning/competence';
import { ACTIVE_GAP_MS, buildInsights, recordActiveTime, skillHistory } from '../../src/core/stats/insights';
import { createEmptySave, migrateSave } from '../../src/core/storage/saveData';
import { allPassed, fixtureRegistry, outcome } from '../helpers/fixture';

let registry: ContentRegistry;
let clock: Date;
let game: GameService;

const at = (h: number, m: number, s = 0) => new Date(2026, 10, 25, h, m, s);
const solve = (id: string, failedRuns = 0) => {
  const c = registry.challenge(`fx:${id}`) as CodeChallenge;
  for (let i = 0; i < failedRuns; i++) game.recordTestRun(c.id, evaluate(c, outcome(c, {})));
  return game.recordTestRun(c.id, evaluate(c, outcome(c, allPassed(c))));
};

beforeEach(async () => {
  registry = await fixtureRegistry();
  clock = at(10, 0);
  game = new GameService(createEmptySave(), registry, () => clock);
});

describe('active time', () => {
  it('counts gaps between actions up to five minutes and ignores longer pauses', () => {
    const data = createEmptySave();
    recordActiveTime(data, at(10, 0));
    recordActiveTime(data, at(10, 2)); // +120 s
    recordActiveTime(data, at(10, 6)); // +240 s
    recordActiveTime(data, at(10, 30)); // pause of 24 min → 0
    recordActiveTime(data, at(10, 30, 30)); // +30 s
    expect(data.activity.activeSeconds['2026-11-25']).toBe(390);
    expect(ACTIVE_GAP_MS).toBe(300_000);
  });

  it('is recorded by every game transaction', () => {
    game.openLesson('fx:intro');
    clock = at(10, 3);
    game.answerCheck('fx:intro', 'check-1', [1]);
    expect(game.snapshot.activity.activeSeconds['2026-11-25']).toBe(180);
  });

  it('old saves without the new fields still load', () => {
    const raw = JSON.parse(JSON.stringify(createEmptySave())) as { activity: Record<string, unknown>; competence: Record<string, unknown> };
    delete raw.activity.activeSeconds;
    raw.competence['fx.basics'] = { level: 2, evidence: [{ level: 1, source: 'x', at: '2026-11-01T10:00:00.000Z' }, { level: 2, source: 'y', at: '2026-11-03T10:00:00.000Z' }], box: 0, reviewsPassed: 0 };
    const data = migrateSave(raw);
    expect(data.activity.activeSeconds).toEqual({});
    // history is derived from evidence when no level-ups were recorded yet
    expect(skillHistory(data.competence['fx.basics'])).toEqual([
      { level: 1, at: '2026-11-01T10:00:00.000Z' },
      { level: 2, at: '2026-11-03T10:00:00.000Z' },
    ]);
  });
});

describe('level-up history', () => {
  it('records the first time each level is reached, including skipped levels', () => {
    const data = createEmptySave();
    recordEvidence(data, 'fx.basics', COMPETENCE.seen, 'lesson', at(9, 0));
    recordEvidence(data, 'fx.basics', COMPETENCE.independent, 'challenge', at(11, 0));
    recordEvidence(data, 'fx.basics', COMPETENCE.understood, 'lesson', at(12, 0)); // lower: no new entry
    expect(data.competence['fx.basics']?.levelUps.map((l) => [l.level, l.at])).toEqual([
      [1, at(9, 0).toISOString()],
      [2, at(11, 0).toISOString()],
      [3, at(11, 0).toISOString()],
      [4, at(11, 0).toISOString()],
    ]);
  });
});

describe('insights', () => {
  it('derives charts, rates and skill rows from real progress only', () => {
    solve('fix-it'); // solo, first run
    clock = at(10, 4);
    solve('loop-it', 2); // solo, 3 runs
    game.answerPredict('fx:guess', 'nope');
    game.answerPredict('fx:guess', 'A\nB'); // second try
    game.answerQuiz('fx:quiz-one', { q1: [1] }); // first try
    const s = buildInsights(registry, game.snapshot, clock);
    expect(s.activeDays).toHaveLength(14);
    expect(s.activeDays.at(-1)).toEqual({ date: '2026-11-25', seconds: 240 });
    expect(s.solvedPerWeek).toHaveLength(8);
    expect(s.solvedPerWeek.at(-1)).toMatchObject({ week: '2026-W48', count: 4 });
    expect(s.solvedPerWeek.slice(0, -1).every((w) => w.count === 0)).toBe(true);
    expect(s.soloRate).toBe(100);
    expect(s.firstTryRate).toBe(50);
    expect(s.avgRunsToSolve).toBe(2);
    expect(s.byType.find((r) => r.type === 'fix-bug')).toEqual({ type: 'fix-bug', solved: 1, total: 1 });
    expect(s.byLanguage[0]).toMatchObject({ solved: 4, total: 5 });
    const basics = s.skills.find((k) => k.id === 'fx.basics');
    expect(basics?.level).toBe(COMPETENCE.independent);
    expect(basics?.history.map((h) => h.level)).toEqual([1, 2, 3, 4]);
  });

  it('shows no rates before there is data', () => {
    const s = buildInsights(registry, createEmptySave(), clock);
    expect([s.soloRate, s.firstTryRate, s.avgRunsToSolve]).toEqual([null, null, null]);
    expect(s.skills).toEqual([]);
    expect(s.activeTotalSeconds).toBe(0);
  });
});

describe('save defaults', () => {
  it('are never shared between two saves', () => {
    const a = createEmptySave();
    a.activity.days.push('2026-11-25');
    a.stats.runs = 7;
    a.preferences.theme = 'retro-terminal';
    const b = createEmptySave();
    expect(b.activity.days).toEqual([]);
    expect(b.stats.runs).toBe(0);
    expect(b.preferences.theme).toBe('void');
    const c = migrateSave({ schemaVersion: 1 });
    expect(c.activity).not.toBe(b.activity);
  });
});
