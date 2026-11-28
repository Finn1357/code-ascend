/**
 * Weekly Ops (milestone 2.4): three optional objectives per calendar week (Monday–Sunday, local time).
 *
 * Ethics (GAME_DESIGN §8): suggestions, not obligations. There is no weekly streak, nothing is lost
 * when a week is skipped, and progress is derived from things the learner did anyway (timestamps in
 * the save data) — so no extra bookkeeping can drift out of sync. XP is granted once per objective
 * and week through keyed ledger entries.
 */
import type { ContentRegistry } from '../content/registry';
import { isCodeChallenge, type Challenge } from '../content/schema';
import { grant, hasGrant } from '../progression/progression';
import type { SaveData } from '../storage/saveData';
import { DAY_MS, addDays, hashString } from '../util/time';

export const WEEKLY_XP = { objective: 25, allDone: 50 } as const;
export const WEEKLY_PICKS = 3;

export type WeeklyObjectiveId = 'missions' | 'lessons' | 'solo' | 'memory-sync' | 'field-ops' | 'trial';

interface Ctx {
  data: SaveData;
  registry: ContentRegistry;
}

interface Range {
  from: number;
  to: number;
}

interface ObjectiveDef {
  id: WeeklyObjectiveId;
  target: number;
  title: string;
  available: (ctx: Ctx) => boolean;
  progress: (ctx: Ctx, range: Range) => number;
}

const FIELD_OPS_TYPES = new Set(['code-review', 'debug-detective', 'test-writing']);

const inRange = (iso: string | undefined, range: Range) => {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return t >= range.from && t < range.to;
};
const unsolved = (ctx: Ctx, filter: (c: Challenge) => boolean) => ctx.registry.allChallenges().some((c) => filter(c) && !ctx.data.challenges[c.id]?.solvedAt);
const solvedIn = (ctx: Ctx, range: Range, filter: (c: Challenge) => boolean) =>
  ctx.registry.allChallenges().filter((c) => filter(c) && inRange(ctx.data.challenges[c.id]?.solvedAt, range)).length;

export const WEEKLY_OBJECTIVES: readonly ObjectiveDef[] = [
  {
    id: 'missions',
    target: 3,
    title: 'Solve 3 missions',
    available: (ctx) => ctx.registry.allChallenges().filter((c) => !ctx.data.challenges[c.id]?.solvedAt).length >= 3,
    progress: (ctx, range) => solvedIn(ctx, range, () => true),
  },
  {
    id: 'lessons',
    target: 2,
    title: 'Complete 2 lessons',
    available: (ctx) => ctx.registry.allLessons().filter((l) => !ctx.data.lessons[l.id]?.completedAt).length >= 2,
    progress: (ctx, range) => ctx.registry.allLessons().filter((l) => inRange(ctx.data.lessons[l.id]?.completedAt, range)).length,
  },
  {
    id: 'solo',
    target: 1,
    title: 'Solve a code mission solo',
    available: (ctx) => unsolved(ctx, isCodeChallenge),
    progress: (ctx, range) => solvedIn(ctx, range, (c) => isCodeChallenge(c) && !!ctx.data.challenges[c.id]?.solo),
  },
  {
    id: 'memory-sync',
    target: 1,
    title: 'Finish a Memory Sync',
    available: (ctx) => Object.values(ctx.data.competence).some((c) => c.box >= 0),
    progress: (ctx, range) => ctx.data.ledger.filter((e) => e.key.startsWith('review:') && inRange(e.at, range)).length,
  },
  {
    id: 'field-ops',
    target: 1,
    title: 'Solve a Field Ops mission',
    available: (ctx) => unsolved(ctx, (c) => FIELD_OPS_TYPES.has(c.type)),
    progress: (ctx, range) => solvedIn(ctx, range, (c) => FIELD_OPS_TYPES.has(c.type)),
  },
  {
    id: 'trial',
    target: 1,
    title: 'Finish a Speed Run or Nightmare trial',
    available: (ctx) => ctx.registry.allChallenges().some((c) => isCodeChallenge(c) && c.type !== 'project' && !!ctx.data.challenges[c.id]?.solvedAt),
    progress: (ctx, range) =>
      Object.values(ctx.data.trials).filter((t) => inRange(t.speedrun?.lastAt, range) || inRange(t.nightmare?.lastAt, range)).length,
  },
];

/** Monday 00:00 (local) of the week containing `date`. */
export function weekStart(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** ISO-8601 week key, e.g. "2026-W48" (local calendar). */
export function weekKey(date: Date): string {
  const thursday = addDays(weekStart(date), 3);
  const year = thursday.getFullYear();
  const firstThursday = addDays(weekStart(new Date(year, 0, 4)), 3);
  const week = 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * DAY_MS));
  return `${year}-W${String(week).padStart(2, '0')}`;
}

function weekRange(now: Date): Range {
  const start = weekStart(now);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
  return { from: start.getTime(), to: end.getTime() };
}

/** Deterministic pick of this week's objectives among those the learner can actually do. */
export function pickWeekly(registry: ContentRegistry, data: SaveData, now: Date): WeeklyObjectiveId[] {
  const available = WEEKLY_OBJECTIVES.filter((o) => o.available({ data, registry })).map((o) => o.id);
  if (available.length === 0) return [];
  const offset = hashString(`weekly:${weekKey(now)}`) % available.length;
  const rotated = [...available.slice(offset), ...available.slice(0, offset)];
  return rotated.slice(0, WEEKLY_PICKS);
}

/** This week's objectives: the persisted pick if it belongs to this week, otherwise a fresh (pure) pick. */
export function currentWeeklyIds(registry: ContentRegistry, data: SaveData, now: Date): WeeklyObjectiveId[] {
  const key = weekKey(now);
  return data.weekly?.week === key ? (data.weekly.objectives as WeeklyObjectiveId[]) : pickWeekly(registry, data, now);
}

export interface WeeklyStatus {
  week: string;
  endsAt: string;
  objectives: { id: WeeklyObjectiveId; target: number; progress: number; done: boolean; xp: number; earned: boolean }[];
  allDone: boolean;
  bonusXp: number;
  /** the completion bonus is really in the ledger (not just implied by progress) */
  bonusEarned: boolean;
}

export function weeklyStatus(registry: ContentRegistry, data: SaveData, now: Date): WeeklyStatus | null {
  const ids = currentWeeklyIds(registry, data, now);
  if (ids.length === 0) return null;
  const key = weekKey(now);
  const range = weekRange(now);
  const objectives = ids.flatMap((id) => {
    const def = WEEKLY_OBJECTIVES.find((o) => o.id === id);
    if (!def) return [];
    const progress = Math.min(def.target, def.progress({ data, registry }, range));
    return [{ id, target: def.target, progress, done: progress >= def.target, xp: WEEKLY_XP.objective, earned: hasGrant(data, `weekly:${key}:${id}`) }];
  });
  return {
    week: key,
    endsAt: new Date(range.to).toISOString(),
    objectives,
    allDone: objectives.length > 0 && objectives.every((o) => o.done),
    bonusXp: WEEKLY_XP.allDone,
    bonusEarned: hasGrant(data, `weekly:${key}:all`),
  };
}

/**
 * Persists this week's pick (first activity of the week) and grants XP for finished objectives.
 * Called inside every GameService transaction; idempotent through the ledger keys.
 */
export function applyWeekly(draft: SaveData, registry: ContentRegistry, now: Date): void {
  const key = weekKey(now);
  if (draft.weekly?.week !== key) {
    const picks = pickWeekly(registry, draft, now);
    if (picks.length === 0) return;
    draft.weekly = { week: key, objectives: picks };
  }
  const status = weeklyStatus(registry, draft, now);
  if (!status) return;
  const at = now.toISOString();
  for (const o of status.objectives) {
    if (!o.done) continue;
    const def = WEEKLY_OBJECTIVES.find((d) => d.id === o.id)!;
    grant(draft, `weekly:${key}:${o.id}`, WEEKLY_XP.objective, `Weekly Ops: ${def.title}`, at);
  }
  if (status.allDone) grant(draft, `weekly:${key}:all`, WEEKLY_XP.allDone, 'Weekly Ops complete', at);
}
