import { beforeEach, describe, expect, it } from 'vitest';
import { evaluate } from '../../src/core/challenges/evaluator';
import type { ContentRegistry } from '../../src/core/content/registry';
import type { CodeChallenge } from '../../src/core/content/schema';
import { GameError, GameService } from '../../src/core/game/gameService';
import { COMPETENCE } from '../../src/core/learning/competence';
import { totalXp } from '../../src/core/progression/progression';
import { createEmptySave } from '../../src/core/storage/saveData';
import { buildAppState } from '../../src/core/state/views';
import { allPassed, fixtureRegistry, outcome } from '../helpers/fixture';

let registry: ContentRegistry;
let clock: Date;
let game: GameService;

const code = (id: string) => registry.challenge(`fx:${id}`) as CodeChallenge;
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

beforeEach(async () => {
  registry = await fixtureRegistry();
  clock = new Date(2026, 10, 28, 10, 0, 0);
  game = new GameService(createEmptySave(), registry, () => clock);
  onboard();
});

describe('lessons', () => {
  it('requires every check to be answered correctly before completion', () => {
    game.openLesson('fx:intro');
    expect(() => game.completeLesson('fx:intro')).toThrow(GameError);
    const wrong = game.answerCheck('fx:intro', 'check-1', [0]);
    expect(wrong.result.correct).toBe(false);
    expect(wrong.result.correctAnswer).toBeUndefined();
    const right = game.answerCheck('fx:intro', 'check-1', [1]);
    expect(right.result).toMatchObject({ correct: true, correctAnswer: [1] });
    const done = game.completeLesson('fx:intro');
    expect(done.reward.xpGained).toBe(20);
    expect(game.snapshot.competence['fx.basics']?.level).toBe(COMPETENCE.understood);
  });

  it('awards lesson XP only once', () => {
    game.answerCheck('fx:intro', 'check-1', [1]);
    game.completeLesson('fx:intro');
    const again = game.completeLesson('fx:intro');
    expect(again.reward.xpGained).toBe(0);
  });
});

describe('code challenges', () => {
  it('rewards a solo solve with base + solo bonus, independent competence and bonus objectives', () => {
    const c = code('fix-it');
    const tx = game.recordTestRun(c.id, evaluate(c, outcome(c, allPassed(c))));
    expect(tx.result.newlySolved).toBe(true);
    expect(tx.reward.xp.map((x) => x.key)).toEqual(['solve:fx:fix-it', 'solo:fx:fix-it', 'bonus:fx:fix-it:short']);
    expect(tx.reward.xpGained).toBe(70 + 35 + 25);
    expect(game.snapshot.competence['fx.basics']?.level).toBe(COMPETENCE.independent);
    expect(game.snapshot.stats.bugsFixed).toBe(2);
    expect(game.snapshot.achievements['works-on-my-machine']).toBeDefined();
  });

  it('cannot be farmed by re-running a solved challenge', () => {
    const c = code('fix-it');
    game.recordTestRun(c.id, evaluate(c, outcome(c, allPassed(c))));
    const xp = totalXp(game.snapshot);
    for (let i = 0; i < 5; i++) game.recordTestRun(c.id, evaluate(c, outcome(c, allPassed(c))));
    expect(totalXp(game.snapshot)).toBe(xp);
    expect(game.snapshot.stats.bugsFixed).toBe(2);
  });

  it('treats hints as assisted competence without the solo bonus — but never deducts XP', () => {
    const c = code('fix-it');
    game.useHint(c.id);
    const tx = game.recordTestRun(c.id, evaluate(c, outcome(c, allPassed(c))));
    expect(tx.reward.xp.map((x) => x.key)).not.toContain('solo:fx:fix-it');
    expect(tx.reward.xp.find((x) => x.key === 'solve:fx:fix-it')?.amount).toBe(70);
    expect(game.snapshot.competence['fx.basics']?.level).toBe(COMPETENCE.assisted);
  });

  it('rewards grit after three or more failing runs', () => {
    const c = code('fix-it');
    for (let i = 0; i < 3; i++) game.recordTestRun(c.id, evaluate(c, outcome(c, { t1: 'failed' })));
    const tx = game.recordTestRun(c.id, evaluate(c, outcome(c, allPassed(c))));
    expect(tx.reward.xp.map((x) => x.key)).toContain('grit:fx:fix-it');
  });

  it('requires a real attempt before revealing the solution', () => {
    const c = code('fix-it');
    expect(() => game.revealSolution(c.id)).toThrow(GameError);
    game.recordTestRun(c.id, evaluate(c, outcome(c, { t1: 'failed' })));
    game.revealSolution(c.id);
    const tx = game.recordTestRun(c.id, evaluate(c, outcome(c, allPassed(c))));
    expect(tx.reward.xp.map((x) => x.key)).not.toContain('solo:fx:fix-it');
    expect(game.snapshot.challenges[c.id]?.solo).toBe(false);
  });

  it('marks a module as tested out when all placement missions are solved', () => {
    const c = code('fix-it');
    game.recordTestRun(c.id, evaluate(c, outcome(c, allPassed(c))));
    expect(game.snapshot.path.testedOutModules).toContain('fx:m1');
  });
});

describe('boss battles', () => {
  it('derives HP from real test results and grants stage XP once', () => {
    const boss = code('big-boss');
    const first = evaluate(boss, outcome(boss, { a: 'passed', b: 'passed', c: 'failed' }));
    expect(first.hp).toEqual({ max: 1000, remaining: 400 });
    const tx1 = game.recordTestRun(boss.id, first);
    expect(tx1.result.stagesCleared).toEqual(['s1']);
    expect(game.snapshot.stats.bugsFixed).toBe(3);
    const tx2 = game.recordTestRun(boss.id, first);
    expect(tx2.reward.xpGained).toBe(0);
    const win = game.recordTestRun(boss.id, evaluate(boss, outcome(boss, allPassed(boss))));
    expect(win.result.newlySolved).toBe(true);
    expect(game.snapshot.competence['fx.boss']?.level).toBe(COMPETENCE.transfer);
    expect(game.snapshot.achievements['core-breach']).toBeDefined();
  });
});

describe('predict-output and quiz', () => {
  it('normalises whitespace and counts first-try predictions', () => {
    const wrong = game.answerPredict('fx:guess', 'A\nC');
    expect(wrong.result.correct).toBe(false);
    const right = game.answerPredict('fx:guess', 'A  \r\nB\n\n');
    expect(right.result).toEqual({ correct: true, newlySolved: true });
    expect(game.snapshot.stats.predictFirstTry).toBe(0);
    expect(game.snapshot.competence['fx.basics']?.level).toBe(COMPETENCE.understood);
  });

  it('checks every quiz question', () => {
    const tx = game.answerQuiz('fx:quiz-one', { q1: [0] });
    expect(tx.result.correct).toBe(false);
    expect(tx.result.perQuestion.q1).toEqual({ correct: false, explanation: 'because', answer: [1] });
    expect(game.answerQuiz('fx:quiz-one', { q1: [1] }).result.newlySolved).toBe(true);
  });
});

describe('spaced repetition and comeback', () => {
  it('schedules reviews and never lowers competence on a failed review', () => {
    game.answerCheck('fx:intro', 'check-1', [1]);
    game.completeLesson('fx:intro');
    const c = game.snapshot.competence['fx.basics']!;
    expect(c.box).toBe(0);
    clock = new Date(clock.getTime() + 2 * 86_400_000);
    const tx = game.finishReview([{ skillId: 'fx.basics', correct: false }]);
    expect(tx.reward.xpGained).toBe(15);
    expect(game.snapshot.competence['fx.basics']?.level).toBe(COMPETENCE.understood);
    expect(game.snapshot.competence['fx.basics']?.box).toBe(0);
    const again = game.finishReview([{ skillId: 'fx.basics', correct: true }]);
    expect(again.reward.xpGained).toBe(0);
    expect(game.snapshot.competence['fx.basics']?.box).toBe(1);
  });

  it('welcomes learners back after 7+ days without removing anything', () => {
    game.startSession();
    const c = code('fix-it');
    game.recordTestRun(c.id, evaluate(c, outcome(c, allPassed(c))));
    const xp = totalXp(game.snapshot);
    clock = new Date(clock.getTime() + 9 * 86_400_000);
    const tx = game.startSession();
    expect(tx.result).toEqual({ comeback: true, daysAway: 9 });
    expect(tx.reward.achievements.map((a) => a.id)).toContain('rise-again');
    expect(totalXp(game.snapshot)).toBe(xp);
    expect(game.snapshot.challenges[c.id]?.solvedAt).toBeDefined();
  });
});

describe('themes and preferences', () => {
  it('only allows unlocked themes and charges skill points', () => {
    expect(() => game.updatePreferences({ theme: 'neon-district' })).toThrow(GameError);
    expect(() => game.unlockTheme('neon-district')).toThrow(/Skill Points/);
    game.snapshot.ledger.push({ key: 'test:xp', amount: 400, reason: 'test', at: clock.toISOString() });
    game.unlockTheme('neon-district');
    expect(game.snapshot.unlocks.spentSkillPoints).toBe(2);
    game.updatePreferences({ theme: 'neon-district' });
    expect(game.snapshot.preferences.theme).toBe('neon-district');
  });
});

describe('app state', () => {
  it('never exposes hidden internals and reflects progress', () => {
    const state = buildAppState({ registry, data: game.snapshot, now: clock, runtimes: { python: { status: 'ready', sandbox: 'process' } }, trusted: true, version: 't' });
    expect(state.profile?.callsign).toBe('Ada');
    expect(state.recommendation.primary?.itemId).toBe('fx:intro');
    expect(state.trees[0]?.nodes.find((n) => n.id === 'fx.loops')?.state).toBe('locked');
    expect(state.achievements.some((a) => a.id === 'polyglot')).toBe(false);
  });
});
