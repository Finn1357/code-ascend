// Milestone 1 — validation. Input comes from outside (JSON), so it starts as `unknown`.
import type { Job, Result } from './types.ts';

/** Checks one raw job; the error names the first field that is wrong. */
export function parseJob(input: unknown): Result<Job> {
  throw new Error('parseJob is not implemented yet');
}

/** Valid jobs in input order, plus how many inputs were rejected. */
export function parseJobs(inputs: unknown[]): { jobs: Job[]; rejected: number } {
  throw new Error('parseJobs is not implemented yet');
}
