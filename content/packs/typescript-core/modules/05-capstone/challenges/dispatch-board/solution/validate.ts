// Milestone 1 — validation. Input comes from outside (JSON), so it starts as `unknown`.
import type { Job, JobKind, Priority, Result } from './types.ts';

const KINDS: readonly JobKind[] = ['repair', 'delivery', 'scan'];
const PRIORITIES: readonly Priority[] = ['low', 'normal', 'critical'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Checks one raw job; the error names the first field that is wrong. */
export function parseJob(input: unknown): Result<Job> {
  if (!isRecord(input)) return { ok: false, error: 'not an object' };
  const { id, kind, priority, minutes } = input;
  if (typeof id !== 'string' || id.trim() === '') return { ok: false, error: 'id' };
  if (!KINDS.some((k) => k === kind)) return { ok: false, error: 'kind' };
  if (!PRIORITIES.some((p) => p === priority)) return { ok: false, error: 'priority' };
  if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes <= 0) return { ok: false, error: 'minutes' };
  return { ok: true, value: { id: id.trim(), kind: kind as JobKind, priority: priority as Priority, minutes } };
}

/** Valid jobs in input order, plus how many inputs were rejected. */
export function parseJobs(inputs: unknown[]): { jobs: Job[]; rejected: number } {
  const jobs: Job[] = [];
  let rejected = 0;
  for (const input of inputs) {
    const result = parseJob(input);
    if (result.ok) jobs.push(result.value);
    else rejected += 1;
  }
  return { jobs, rejected };
}
