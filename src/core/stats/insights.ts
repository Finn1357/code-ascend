/**
 * Statistics (milestone 2.5). Pure. Everything is derived from the save data; nothing is guessed.
 *
 * Active time is an *estimate* and labelled as such in the UI: the gap between two consecutive
 * actions (running code, answering, opening a lesson …) counts as active time when it is at most
 * ACTIVE_GAP_MS. Longer pauses count as zero, so reading for a long time without acting is
 * under-counted rather than inflated.
 */
import type { ContentRegistry } from '../content/registry';
import { LANGUAGE_INFO, type LanguageId } from '../content/languages';
import { isCodeChallenge } from '../content/schema';
import { weekKey, weekStart } from '../learning/weekly';
import type { SaveData, SkillCompetence } from '../storage/saveData';
import { addDays, dateKey } from '../util/time';

export const ACTIVE_GAP_MS = 5 * 60_000;
const KEEP_DAYS = 400;

/** Adds the time since the previous action to today's active time (called on every transaction). */
export function recordActiveTime(data: SaveData, now: Date): void {
  const activity = data.activity;
  const last = activity.lastEventAt ? new Date(activity.lastEventAt).getTime() : NaN;
  const gap = now.getTime() - last;
  if (Number.isFinite(gap) && gap > 0 && gap <= ACTIVE_GAP_MS) {
    const key = dateKey(now);
    activity.activeSeconds[key] = Math.round(((activity.activeSeconds[key] ?? 0) + gap / 1000) * 10) / 10;
    const keys = Object.keys(activity.activeSeconds).sort();
    for (const old of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete activity.activeSeconds[old];
  }
  activity.lastEventAt = now.toISOString();
}

/** When each competence level was first reached; older saves fall back to the (capped) evidence list. */
export function skillHistory(c: SkillCompetence | undefined): { level: number; at: string }[] {
  if (!c) return [];
  if (c.levelUps.length) return [...c.levelUps].sort((a, b) => a.level - b.level);
  const firsts = new Map<number, string>();
  for (const e of [...c.evidence].sort((a, b) => a.at.localeCompare(b.at))) {
    for (let l = 1; l <= e.level; l++) if (!firsts.has(l)) firsts.set(l, e.at);
  }
  return [...firsts.entries()].filter(([level]) => level <= c.level).map(([level, at]) => ({ level, at }));
}

export interface InsightsData {
  /** last 14 local days, oldest first */
  activeDays: { date: string; seconds: number }[];
  activeWeekSeconds: number;
  activeTotalSeconds: number;
  /** last 8 ISO weeks, oldest first */
  solvedPerWeek: { week: string; start: string; count: number }[];
  byType: { type: string; solved: number; total: number }[];
  byLanguage: { language: LanguageId; title: string; solved: number; total: number; lessons: number; lessonsTotal: number }[];
  /** share of solved code missions finished without hints or reveal, 0–100 */
  soloRate: number | null;
  /** share of solved predict/quiz/review/detective missions answered right on the first attempt, 0–100 */
  firstTryRate: number | null;
  /** mean number of test runs until a code mission was solved */
  avgRunsToSolve: number | null;
  skills: { id: string; title: string; packId: string; language: LanguageId; level: number; history: { level: number; at: string }[]; reviewsPassed: number; nextReviewAt?: string }[];
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null);

export function buildInsights(registry: ContentRegistry, data: SaveData, now: Date): InsightsData {
  const activeDays = Array.from({ length: 14 }, (_, i) => {
    const date = dateKey(addDays(now, i - 13));
    return { date, seconds: Math.round(data.activity.activeSeconds[date] ?? 0) };
  });
  const monday = dateKey(weekStart(now));
  const activeWeekSeconds = Object.entries(data.activity.activeSeconds)
    .filter(([d]) => d >= monday)
    .reduce((n, [, s]) => n + s, 0);
  const activeTotalSeconds = Object.values(data.activity.activeSeconds).reduce((n, s) => n + s, 0);

  const challenges = registry.allChallenges();
  const solved = challenges.filter((c) => data.challenges[c.id]?.solvedAt);
  const thisWeek = weekStart(now);
  const solvedPerWeek = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(thisWeek, (i - 7) * 7);
    const from = weekStart(start).getTime();
    const to = weekStart(addDays(start, 7)).getTime();
    const count = solved.filter((c) => {
      const t = new Date(data.challenges[c.id]!.solvedAt!).getTime();
      return t >= from && t < to;
    }).length;
    return { week: weekKey(start), start: dateKey(start), count };
  });

  const types = [...new Set(challenges.map((c) => c.type))];
  const byType = types
    .map((type) => ({ type, solved: solved.filter((c) => c.type === type).length, total: challenges.filter((c) => c.type === type).length }))
    .sort((a, b) => b.total - a.total || a.type.localeCompare(b.type));

  const byLanguage = registry.packs.map((p) => ({
    language: p.manifest.language,
    title: LANGUAGE_INFO[p.manifest.language].title,
    solved: p.challenges.filter((c) => data.challenges[c.id]?.solvedAt).length,
    total: p.challenges.length,
    lessons: p.lessons.filter((l) => data.lessons[l.id]?.completedAt).length,
    lessonsTotal: p.lessons.length,
  }));

  const solvedCode = solved.filter(isCodeChallenge);
  const soloRate = pct(solvedCode.filter((c) => data.challenges[c.id]?.solo).length, solvedCode.length);
  const answered = solved.filter((c) => !isCodeChallenge(c) && data.challenges[c.id]?.correctFirstTry !== undefined);
  const firstTryRate = pct(answered.filter((c) => data.challenges[c.id]?.correctFirstTry).length, answered.length);
  const runs = solvedCode.map((c) => (data.challenges[c.id]?.failedRunsBeforeSolve ?? 0) + 1);
  const avgRunsToSolve = runs.length ? Math.round((runs.reduce((a, b) => a + b, 0) / runs.length) * 10) / 10 : null;

  const skills = registry.packs.flatMap((p) =>
    p.skillTree.nodes
      .map((n) => ({ node: n, c: data.competence[n.id] }))
      .filter(({ c }) => (c?.level ?? 0) > 0)
      .map(({ node, c }) => ({
        id: node.id,
        title: node.title,
        packId: p.manifest.id,
        language: p.manifest.language,
        level: c!.level,
        history: skillHistory(c),
        reviewsPassed: c!.reviewsPassed,
        ...(c!.nextReviewAt ? { nextReviewAt: c!.nextReviewAt } : {}),
      })),
  );

  return { activeDays, activeWeekSeconds: Math.round(activeWeekSeconds), activeTotalSeconds: Math.round(activeTotalSeconds), solvedPerWeek, byType, byLanguage, soloRate, firstTryRate, avgRunsToSolve, skills };
}
