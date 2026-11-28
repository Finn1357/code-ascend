/** Evaluator, skill tree, recommendations, views sanitisation. */
import { describe, expect, it } from 'vitest';
import { evaluate, toRunView } from '../../src/core/challenges/evaluator';
import type { CodeChallenge } from '../../src/core/content/schema';
import { GameService } from '../../src/core/game/gameService';
import { recommend } from '../../src/core/learning/recommendations';
import { computeNodeStates } from '../../src/core/skilltree/engine';
import { buildChallengeView, buildLessonView } from '../../src/core/state/views';
import { createEmptySave } from '../../src/core/storage/saveData';
import { allPassed, fixtureRegistry, outcome } from '../helpers/fixture';

const registry = await fixtureRegistry();
const code = (id: string) => registry.challenge(`fx:${id}`) as CodeChallenge;
const now = new Date(2026, 10, 28);

describe('evaluator', () => {
  it('reports syntax errors with the error line', () => {
    const c = code('fix-it');
    const e = evaluate(c, outcome(c, {}, { status: 'syntax-error', syntax: { type: 'SyntaxError', message: 'invalid syntax', line: 3, column: 5, text: 'def (' } }));
    expect(e.status).toBe('syntax-error');
    expect(e.errorLine).toBe(3);
    expect(e.tests.every((t) => t.status === 'not-run')).toBe(true);
  });

  it('is not solved when tests pass but required quality rules fail', () => {
    const c = { ...code('fix-it'), quality: [{ rule: 'no-bare-except' as const }] };
    const o = outcome(c, allPassed(c), { quality: [{ rule: 'no-bare-except', passed: false, message: 'bare except', line: 4 }] });
    const e = evaluate(c, o);
    expect(e.solved).toBe(false);
    expect(e.message).toMatch(/quality/);
  });

  it('locks later stages of sequential projects', () => {
    const boss = { ...code('big-boss'), sequential: true, boss: undefined };
    const e = evaluate(boss, outcome(boss, { a: 'passed', b: 'failed', c: 'passed' }));
    expect(e.stages.map((s) => s.locked)).toEqual([false, true]);
    expect(e.tests.find((t) => t.id === 'c')?.status).toBe('locked');
    expect(e.solved).toBe(false);
  });

  it('attributes timeouts and reports missing results honestly', () => {
    const c = code('fix-it');
    const e = evaluate(c, { result: null, timedOut: true, cancelled: false, truncated: false, durationMs: 10000, failure: 'time limit' });
    expect(e.status).toBe('timeout');
    expect(e.solved).toBe(false);
  });

  it('strips hidden-test details before they reach the webview', () => {
    const c = code('fix-it');
    const view = toRunView(evaluate(c, outcome(c, { t1: 'passed', t2: 'failed' })), false);
    const hidden = view.tests.find((t) => t.id === 't2')!;
    expect(hidden.hidden).toBe(true);
    expect(hidden.call).toBeUndefined();
    expect(hidden.expected).toBeUndefined();
    expect(hidden.actual).toBeUndefined();
    expect(hidden.hint).toBe('think');
  });
});

describe('skill tree', () => {
  it('derives locked / available / in-progress / completed states', () => {
    const data = createEmptySave();
    let nodes = computeNodeStates(registry, data);
    expect(nodes.get('fx.basics')?.state).toBe('available');
    expect(nodes.get('fx.loops')?.state).toBe('locked');
    const game = new GameService(data, registry, () => now);
    game.openLesson('fx:intro');
    nodes = computeNodeStates(registry, game.snapshot);
    expect(nodes.get('fx.basics')?.state).toBe('in-progress');
  });

  it('treats skipped modules as satisfied prerequisites without granting competence', () => {
    const data = createEmptySave();
    data.path.skippedModules = ['fx:m1'];
    const nodes = computeNodeStates(registry, data);
    expect(nodes.get('fx.basics')?.state).toBe('completed');
    expect(nodes.get('fx.loops')?.state).toBe('completed');
    expect(nodes.get('fx.boss')?.state).toBe('available');
    expect(data.competence['fx.basics']).toBeUndefined();
  });
});

describe('recommendations', () => {
  it('suggests the first unfinished path item, then resumes attempted missions', () => {
    const game = new GameService(createEmptySave(), registry, () => now);
    expect(recommend(registry, game.snapshot, now).primary).toMatchObject({ kind: 'next', itemId: 'fx:intro' });
    const c = code('fix-it');
    game.recordTestRun(c.id, evaluate(c, outcome(c, { t1: 'failed' })));
    const rec = recommend(registry, game.snapshot, now);
    expect(rec.primary).toMatchObject({ kind: 'resume', itemId: 'fx:fix-it', reason: 'rec.resume' });
    expect(rec.alternatives.some((a) => a.itemId === 'fx:intro')).toBe(true);
  });
});

describe('view sanitisation', () => {
  it('does not send check answers or unrevealed solutions', () => {
    const data = createEmptySave();
    const lesson = buildLessonView(registry, data, registry.lesson('fx:intro')!);
    const check = lesson.blocks.find((b) => b.type === 'check');
    expect(check).toBeDefined();
    expect(JSON.stringify(check)).not.toContain('answer');
    const view = buildChallengeView(registry, data, code('fix-it'), { now });
    expect(view.solution).toBeUndefined();
    expect(view.explanation).toBeUndefined();
    expect(view.tests.find((t) => t.id === 't2')?.preview).toBeUndefined();
    expect(view.tests.find((t) => t.id === 't1')?.preview).toBe('f(1) → 2');
  });
});
