/**
 * Memory Sync — Leitner-style spaced repetition (GAME_DESIGN.md §4.1).
 * Failing a review never lowers competence; it only schedules the skill sooner.
 */
import type { ContentRegistry, ReviewQuestion } from '../content/registry';
import type { SaveData, SkillCompetence } from '../storage/saveData';
import { addDays, hashString } from '../util/time';

export const INTERVAL_DAYS = [1, 3, 7, 16, 35] as const;
export const MAX_SESSION_QUESTIONS = 5;
/** "What does this print?" items per session — code reading mixed into retrieval practice (milestone 2.5). */
export const MAX_PREDICT_QUESTIONS = 2;

export function isDue(c: SkillCompetence, now: Date): boolean {
  return c.box >= 0 && !!c.nextReviewAt && new Date(c.nextReviewAt).getTime() <= now.getTime();
}

export function dueSkills(data: SaveData, registry: ContentRegistry, now: Date): string[] {
  return Object.entries(data.competence)
    .filter(([skillId, c]) => isDue(c, now) && registry.reviewQuestions(skillId).length > 0)
    .sort(([, a], [, b]) => (a.nextReviewAt ?? '').localeCompare(b.nextReviewAt ?? ''))
    .map(([skillId]) => skillId);
}

export function nextDueAt(data: SaveData): string | undefined {
  return Object.values(data.competence)
    .filter((c) => c.box >= 0 && c.nextReviewAt)
    .map((c) => c.nextReviewAt!)
    .sort()[0];
}

/**
 * Picks up to MAX_SESSION_QUESTIONS questions from due skills. With `includeKnown` (comeback refresher),
 * understood skills that are not due yet are used as a fallback.
 */
export function buildReviewSession(data: SaveData, registry: ContentRegistry, now: Date, includeKnown = false): ReviewQuestion[] {
  let skills = dueSkills(data, registry, now);
  if (skills.length === 0 && includeKnown) {
    skills = Object.entries(data.competence)
      .filter(([skillId, c]) => c.level >= 2 && registry.reviewQuestions(skillId).length > 0)
      .map(([skillId]) => skillId);
  }
  const picked: ReviewQuestion[] = [];
  const used = new Set<string>();
  for (let round = 0; round < 3 && picked.length < MAX_SESSION_QUESTIONS; round++) {
    for (const skillId of skills) {
      if (picked.length >= MAX_SESSION_QUESTIONS) break;
      const predictsFull = picked.filter((q) => q.kind === 'predict').length >= MAX_PREDICT_QUESTIONS;
      const pool = registry.reviewQuestions(skillId).filter((q) => !used.has(q.id) && !(predictsFull && q.kind === 'predict'));
      if (pool.length === 0) continue;
      const c = data.competence[skillId];
      const offset = hashString(`${skillId}:${c?.reviewsPassed ?? 0}:${c?.box ?? 0}:${round}`) % pool.length;
      const q = pool[offset]!;
      used.add(q.id);
      picked.push(q);
    }
  }
  return picked;
}

export function applyReviewOutcome(c: SkillCompetence, correct: boolean, now: Date): void {
  if (correct) {
    c.box = Math.min(INTERVAL_DAYS.length - 1, Math.max(0, c.box) + 1);
    c.reviewsPassed += 1;
  } else {
    c.box = 0;
  }
  c.nextReviewAt = addDays(now, INTERVAL_DAYS[c.box] ?? 1).toISOString();
}
