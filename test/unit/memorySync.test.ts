/** Memory Sync with code reading (milestone 2.5): predict items from verified lesson examples. */
import { beforeAll, describe, expect, it } from 'vitest';
import { loadPacksFromDirectory } from '../../src/core/content/nodeFs';
import { isPredictable, type ContentRegistry } from '../../src/core/content/registry';
import { gradeReviewAnswer } from '../../src/core/game/gameService';
import { MAX_PREDICT_QUESTIONS, buildReviewSession } from '../../src/core/learning/spacedRepetition';
import { createEmptySave } from '../../src/core/storage/saveData';
import { toReviewQuestionView } from '../../src/core/state/views';
import { PACKS } from '../helpers/python';

let registry: ContentRegistry;

beforeAll(async () => {
  registry = await loadPacksFromDirectory(PACKS, 'builtin');
});

describe('predict review items', () => {
  it('come only from short, runnable lesson examples with a verified output and no input', () => {
    const items = registry.allSkillNodes().flatMap((n) => registry.reviewQuestions(n.id)).filter((q) => q.kind === 'predict');
    expect(items.length).toBeGreaterThanOrEqual(30);
    for (const q of items) {
      expect(q.expected?.trim().length, q.id).toBeGreaterThan(0);
      expect(q.code?.split('\n').length ?? 99, q.id).toBeLessThanOrEqual(14);
      expect(q.code ?? '', q.id).not.toMatch(/\binput\s*\(/);
      expect(q.options).toEqual([]);
      expect(q.language, q.id).toBeDefined();
    }
    for (const lang of ['python', 'javascript', 'typescript']) expect(items.some((q) => q.language === lang), lang).toBe(true);
    expect(isPredictable({ type: 'code', id: 'x', language: 'python', code: 'name = input()\nprint(name)', runnable: true, expectedOutput: 'Ada' })).toBe(false);
    expect(isPredictable({ type: 'code', id: 'x', language: 'python', code: 'print(1)', runnable: false, expectedOutput: '1' })).toBe(false);
  });

  it('never leak the expected output into the webview question', () => {
    const q = registry.reviewQuestions('py.loops').find((x) => x.kind === 'predict')!;
    const view = toReviewQuestionView(registry, q);
    expect(view.kind).toBe('predict');
    expect(JSON.stringify(view)).not.toContain(JSON.stringify(q.expected));
    expect(view).not.toHaveProperty('expected');
  });

  it('are graded with the same normalisation as predict-the-output missions', () => {
    const q = { kind: 'predict' as const, answer: [], expected: 'A\nB\n' };
    expect(gradeReviewAnswer(q, [], 'A\r\nB   \n\n')).toBe(true);
    expect(gradeReviewAnswer(q, [], 'A\nC')).toBe(false);
    expect(gradeReviewAnswer({ kind: 'predict', answer: [], expected: '' }, [], '')).toBe(false);
    expect(gradeReviewAnswer({ kind: 'choice', answer: [1, 2] }, [2, 1])).toBe(true);
  });

  it('are mixed into sessions, at most two per session', () => {
    const data = createEmptySave();
    const past = new Date(2026, 10, 1).toISOString();
    for (const node of registry.allSkillNodes().filter((n) => n.id.startsWith('py.'))) {
      data.competence[node.id] = { level: 2, evidence: [], box: 0, nextReviewAt: past, reviewsPassed: 0, levelUps: [] };
    }
    const session = buildReviewSession(data, registry, new Date(2026, 10, 29));
    expect(session.length).toBe(5);
    const predicts = session.filter((q) => q.kind === 'predict').length;
    expect(predicts).toBeGreaterThan(0);
    expect(predicts).toBeLessThanOrEqual(MAX_PREDICT_QUESTIONS);
  });
});
