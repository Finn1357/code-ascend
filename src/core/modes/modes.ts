/**
 * Optional special modes (milestone 2.3). Pure: no Node or VS Code APIs.
 *
 * - Trials replay a mission the learner has already solved: Speed Run (against the own best time)
 *   and Nightmare (no hints, no test details, no solution). Timers exist only here — never in
 *   regular learning missions.
 * - Collections group missions of one kind (test writing, code review, debugging detective,
 *   legacy refactoring).
 * - Planned modes are shown as future work, never as playable (none at the moment — Broken System
 *   became a collection of multi-file missions in 0.7.0).
 */
import type { ContentRegistry } from '../content/registry';
import { isCodeChallenge, type Challenge, type CodeChallenge } from '../content/schema';
import type { SaveData, TrialMode } from '../storage/saveData';

export const MODE_IDS = ['speedrun', 'nightmare', 'test-writing', 'code-review', 'debug-detective', 'legacy', 'broken-system'] as const;
export type ModeId = (typeof MODE_IDS)[number];
export type ModeKind = 'trial' | 'collection' | 'planned';

export const MODE_KIND: Record<ModeId, ModeKind> = {
  speedrun: 'trial',
  nightmare: 'trial',
  'test-writing': 'collection',
  'code-review': 'collection',
  'debug-detective': 'collection',
  legacy: 'collection',
  'broken-system': 'collection',
};

/** Challenge types listed by each collection mode. */
export const COLLECTION_TYPES: Partial<Record<ModeId, readonly string[]>> = {
  'test-writing': ['test-writing'],
  'code-review': ['code-review'],
  'debug-detective': ['debug-detective'],
  legacy: ['refactor'],
  'broken-system': ['broken-system'],
};

/** Nightmare is meant for hard missions: bosses or difficulty 3+. */
export const NIGHTMARE_MIN_DIFFICULTY = 3;

/** Missions a trial mode can ever be played on (solved or not). */
export function isTrialCandidate(challenge: Challenge, mode: TrialMode): challenge is CodeChallenge {
  if (!isCodeChallenge(challenge) || challenge.type === 'project') return false;
  if (mode === 'nightmare') return challenge.type === 'boss' || challenge.difficulty >= NIGHTMARE_MIN_DIFFICULTY;
  return true;
}

/** Why a mission cannot be played as this trial right now, or `null` when it can. */
export function trialBlocker(challenge: Challenge, data: SaveData, mode: TrialMode): string | null {
  if (!isCodeChallenge(challenge)) return 'Trials are available for code missions only.';
  if (challenge.type === 'project') return 'Projects are not available as trials.';
  if (!isTrialCandidate(challenge, mode)) return `Nightmare needs a boss or a mission of difficulty ${NIGHTMARE_MIN_DIFFICULTY} or higher.`;
  if (!data.challenges[challenge.id]?.solvedAt) return 'Solve this mission once before starting a trial.';
  return null;
}

export function trialCandidates(registry: ContentRegistry, mode: TrialMode): CodeChallenge[] {
  return registry.allChallenges().filter((c): c is CodeChallenge => isTrialCandidate(c, mode));
}

export function collectionChallenges(registry: ContentRegistry, mode: ModeId): Challenge[] {
  const types = COLLECTION_TYPES[mode];
  return types ? registry.allChallenges().filter((c) => types.includes(c.type)) : [];
}

/** Elapsed trial time in ms (never negative, even if the clock moved backwards). */
export function trialElapsedMs(startedAt: string, now: Date): number {
  return Math.max(0, now.getTime() - new Date(startedAt).getTime());
}
