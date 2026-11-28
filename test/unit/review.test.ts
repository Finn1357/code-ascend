/** Code review & debugging detective grading (milestone 2.3). Uses the real built-in content. */
import { beforeEach, describe, expect, it } from 'vitest';
import { gradeReview, normalizeMarks, reviewFeedback } from '../../src/core/challenges/review';
import { loadPacksFromDirectory } from '../../src/core/content/nodeFs';
import { snippetLines } from '../../src/core/content/packLoader';
import type { ContentRegistry } from '../../src/core/content/registry';
import type { ReviewChallenge } from '../../src/core/content/schema';
import { GameError, GameService } from '../../src/core/game/gameService';
import { totalXp } from '../../src/core/progression/progression';
import { buildChallengeView } from '../../src/core/state/views';
import { createEmptySave } from '../../src/core/storage/saveData';
import { PACKS } from '../helpers/python';

let registry: ContentRegistry;
let game: GameService;
const clock = new Date(2026, 10, 28, 12, 0, 0);

const review = (id: string) => registry.challenge(id) as ReviewChallenge;
const lineCount = (c: ReviewChallenge) => snippetLines(c.snippetCode).length;

beforeEach(async () => {
  registry ??= await loadPacksFromDirectory(PACKS, 'builtin');
  game = new GameService(createEmptySave(), registry, () => clock);
});

describe('gradeReview', () => {
  it('needs every finding with the right category and tolerates maxFalsePositives', () => {
    const c = review('python-core:pull-request-7741');
    const all = [
      { line: 5, category: 'bug' as const },
      { line: 9, category: 'error-handling' as const },
      { line: 18, category: 'bug' as const },
      { line: 24, category: 'security' as const },
    ];
    expect(gradeReview(c, all, undefined, lineCount(c)).correct).toBe(true);
    // one extra flag is tolerated (maxFalsePositives = 1), two are not
    expect(gradeReview(c, [...all, { line: 2, category: 'readability' }], undefined, lineCount(c)).correct).toBe(true);
    const noisy = gradeReview(c, [...all, { line: 2, category: 'readability' }, { line: 3, category: 'bug' }], undefined, lineCount(c));
    expect(noisy.correct).toBe(false);
    expect(noisy.falsePositiveLines).toEqual([2, 3]);
    // right line, wrong category
    const wrong = gradeReview(c, [...all.slice(0, 3), { line: 24, category: 'performance' }], undefined, lineCount(c));
    expect(wrong.correct).toBe(false);
    expect(wrong.findings.find((f) => f.id === 'eval-injection')?.status).toBe('wrong-category');
    // any line of a multi-line finding counts
    expect(gradeReview(c, [all[0]!, all[1]!, { line: 16, category: 'bug' }, all[3]!], undefined, lineCount(c)).correct).toBe(true);
  });

  it('detective cases ignore categories but need the root-cause answer', () => {
    const c = review('python-core:scan-count');
    expect(gradeReview(c, [{ line: 1, category: 'readability' }], [1], lineCount(c)).correct).toBe(true);
    expect(gradeReview(c, [{ line: 1, category: 'bug' }], [0], lineCount(c))).toMatchObject({ correct: false, questionCorrect: false });
    expect(gradeReview(c, [{ line: 10, category: 'bug' }], [1], lineCount(c)).correct).toBe(false);
  });

  it('feedback names spotted findings but never the location of missed ones', () => {
    const c = review('javascript-core:merge-request-88');
    const grade = gradeReview(c, [{ line: 2, category: 'bug' }, { line: 23, category: 'bug' }], undefined, lineCount(c));
    const fb = reviewFeedback(c, grade);
    expect(fb.found.map((f) => f.id)).toEqual(['off-by-one']);
    expect(fb.wrongCategoryLines).toEqual([23]);
    expect(fb.missed).toBe(2);
    expect(JSON.stringify(fb)).not.toMatch(/swallowed|loose-equality|line": 19|\b3\b.*loose/);
  });

  it('drops duplicate and out-of-range flags', () => {
    expect(normalizeMarks([{ line: 3, category: 'bug' }, { line: 3, category: 'security' }, { line: 99, category: 'bug' }, { line: 0, category: 'bug' }], 10)).toEqual([
      { line: 3, category: 'security' },
    ]);
  });
});

describe('answerReview', () => {
  it('solves once, rewards once, and keeps findings and the fix hidden until solved', () => {
    const id = 'python-core:scan-count';
    const before = buildChallengeView(registry, game.snapshot, review(id), { now: clock });
    expect(before.review?.findings).toBeUndefined();
    expect(before.review?.answer).toBeUndefined();
    expect(before.solution).toBeUndefined();
    expect(before.review?.categories).toEqual([]);
    expect(before.review?.evidence?.stdout).toContain('TUE: 3 scans');
    expect(JSON.stringify(before)).not.toContain('Mutable default argument');

    const miss = game.answerReview(id, [{ line: 9, category: 'bug' }], [1]);
    expect(miss.result).toMatchObject({ correct: false, newlySolved: false });
    expect(miss.result.feedback.missed).toBe(1);

    const hit = game.answerReview(id, [{ line: 1, category: 'bug' }], [1]);
    expect(hit.result).toMatchObject({ correct: true, newlySolved: true });
    expect(hit.reward.xp.map((x) => x.key)).toContain(`solve:${id}`);
    expect(game.snapshot.stats.bugsFound).toBe(1);
    expect(game.snapshot.achievements['case-closed']).toBeDefined();
    const xp = totalXp(game.snapshot);
    game.answerReview(id, [{ line: 1, category: 'bug' }], [1]);
    expect(totalXp(game.snapshot)).toBe(xp);

    const after = buildChallengeView(registry, game.snapshot, review(id), { now: clock });
    expect(after.review?.findings?.map((f) => f.id)).toEqual(['shared-default']);
    expect(after.solution).toContain('log=None');
  });

  it('rejects review answers for other mission types', () => {
    expect(() => game.answerReview('python-core:signal-lost', [], undefined)).toThrow(GameError);
  });
});
