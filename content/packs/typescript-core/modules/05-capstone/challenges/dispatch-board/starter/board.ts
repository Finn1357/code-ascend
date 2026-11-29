// DISPATCH BOARD — main module. The model is in types.ts, validation in validate.ts.
import type { Job } from './types.ts';
import { parseJob, parseJobs } from './validate.ts';

/** Milestone 2 — groups items by a key; the generic keeps the item type. */
export function groupBy<T, K extends string>(items: readonly T[], key: (item: T) => K): Partial<Record<K, T[]>> {
  throw new Error('groupBy is not implemented yet');
}

/** Milestone 3 — fills the shift: critical first, then normal, then low; shorter jobs first within a priority. */
export function schedule(jobs: readonly Job[], capacityMinutes: number): { planned: Job[]; deferred: Job[] } {
  throw new Error('schedule is not implemented yet');
}

/** Raw input → the shift plan as ids, with the number of rejected inputs. */
export function dispatch(inputs: unknown[], capacityMinutes: number): { planned: string[]; deferred: string[]; rejected: number } {
  throw new Error('dispatch is not implemented yet');
}

export { parseJob, parseJobs };
