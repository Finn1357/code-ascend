/**
 * Grading for code-review and debugging-detective missions. Pure.
 *
 * A finding counts as spotted when the learner flags one of its lines with the right category
 * (detective: any flag on its lines — every detective finding is a bug). Flags on lines without
 * a finding are false positives; a mission tolerates `maxFalsePositives` of them.
 * Feedback before solving never reveals where unspotted findings are.
 */
import { REVIEW_CATEGORIES, type ReviewCategory, type ReviewChallenge } from '../content/schema';
import type { ReviewFeedbackView } from '../../shared/viewModels';

export interface ReviewMark {
  line: number;
  category: ReviewCategory;
}

export interface ReviewGrade {
  correct: boolean;
  findings: { id: string; status: 'found' | 'wrong-category' | 'missed'; lines: number[] }[];
  /** flagged lines that belong to no finding */
  falsePositiveLines: number[];
  questionCorrect?: boolean;
}

/** Same set of option indices (order and duplicates ignored) — used by quizzes, checks and reviews. */
export function sameAnswer(a: number[], b: number[]): boolean {
  const sa = [...new Set(a)].sort();
  const sb = [...new Set(b)].sort();
  return sa.length === sb.length && sa.every((v, i) => v === sb[i]);
}

/** One flag per line (the last one wins); lines outside the snippet are dropped. */
export function normalizeMarks(marks: ReviewMark[], lineCount: number): ReviewMark[] {
  const byLine = new Map<number, ReviewCategory>();
  for (const m of marks) {
    if (Number.isInteger(m.line) && m.line >= 1 && m.line <= lineCount && REVIEW_CATEGORIES.includes(m.category)) byLine.set(m.line, m.category);
  }
  return [...byLine.entries()].sort((a, b) => a[0] - b[0]).map(([line, category]) => ({ line, category }));
}

export function gradeReview(challenge: ReviewChallenge, rawMarks: ReviewMark[], answer: number[] | undefined, lineCount: number): ReviewGrade {
  const marks = normalizeMarks(rawMarks, lineCount);
  const detective = challenge.type === 'debug-detective';
  const findingLines = new Set(challenge.findings.flatMap((f) => f.lines));
  const findings = challenge.findings.map((f) => {
    const onFinding = marks.filter((m) => f.lines.includes(m.line));
    const status: 'found' | 'wrong-category' | 'missed' =
      onFinding.length === 0 ? 'missed' : detective || onFinding.some((m) => m.category === f.category) ? 'found' : 'wrong-category';
    return { id: f.id, status, lines: onFinding.map((m) => m.line) };
  });
  const falsePositiveLines = marks.filter((m) => !findingLines.has(m.line)).map((m) => m.line);
  const questionCorrect = challenge.question ? sameAnswer(answer ?? [], challenge.question.answer) : undefined;
  const correct =
    findings.every((f) => f.status === 'found') && falsePositiveLines.length <= challenge.maxFalsePositives && questionCorrect !== false;
  return { correct, findings, falsePositiveLines, ...(questionCorrect !== undefined ? { questionCorrect } : {}) };
}

/** What the learner may see after an attempt: spotted findings by name, everything else only as counts. */
export function reviewFeedback(challenge: ReviewChallenge, grade: ReviewGrade): ReviewFeedbackView {
  return {
    correct: grade.correct,
    found: grade.findings
      .filter((f) => f.status === 'found')
      .map((f) => {
        const def = challenge.findings.find((d) => d.id === f.id)!;
        return { id: f.id, title: def.title, lines: f.lines };
      }),
    wrongCategoryLines: grade.findings.filter((f) => f.status === 'wrong-category').flatMap((f) => f.lines),
    missed: grade.findings.filter((f) => f.status === 'missed').length,
    falsePositives: grade.falsePositiveLines.length,
    maxFalsePositives: challenge.maxFalsePositives,
    ...(grade.questionCorrect !== undefined ? { questionCorrect: grade.questionCorrect } : {}),
  };
}
