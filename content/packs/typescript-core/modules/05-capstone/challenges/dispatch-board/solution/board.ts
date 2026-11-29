// DISPATCH BOARD — main module.
import type { Job, Priority } from './types.ts';
import { parseJob, parseJobs } from './validate.ts';

const RANK: Record<Priority, number> = { critical: 0, normal: 1, low: 2 };

/** Milestone 2 — groups items by a key; the generic keeps the item type. */
export function groupBy<T, K extends string>(items: readonly T[], key: (item: T) => K): Partial<Record<K, T[]>> {
  const groups: Partial<Record<K, T[]>> = {};
  for (const item of items) {
    const k = key(item);
    (groups[k] ??= []).push(item);
  }
  return groups;
}

/** Milestone 3 — fills the shift: critical first, then normal, then low; shorter jobs first within a priority. */
export function schedule(jobs: readonly Job[], capacityMinutes: number): { planned: Job[]; deferred: Job[] } {
  const ordered = [...jobs].sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.minutes - b.minutes || a.id.localeCompare(b.id));
  const planned: Job[] = [];
  const deferred: Job[] = [];
  let used = 0;
  for (const job of ordered) {
    if (used + job.minutes <= capacityMinutes) {
      planned.push(job);
      used += job.minutes;
    } else {
      deferred.push(job);
    }
  }
  return { planned, deferred };
}

/** Raw input → the shift plan as ids, with the number of rejected inputs. */
export function dispatch(inputs: unknown[], capacityMinutes: number): { planned: string[]; deferred: string[]; rejected: number } {
  const { jobs, rejected } = parseJobs(inputs);
  const { planned, deferred } = schedule(jobs, capacityMinutes);
  return { planned: planned.map((j) => j.id), deferred: deferred.map((j) => j.id), rejected };
}

export { parseJob, parseJobs };
