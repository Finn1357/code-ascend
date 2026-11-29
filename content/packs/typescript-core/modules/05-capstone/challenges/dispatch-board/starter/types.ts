// The model of the dispatch board — shared by every module.
export type Priority = 'low' | 'normal' | 'critical';
export type JobKind = 'repair' | 'delivery' | 'scan';

export interface Job {
  id: string;
  kind: JobKind;
  priority: Priority;
  minutes: number;
}

/** Either a value or an error message — no exceptions for expected failures. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
