/**
 * Project tiers (milestone 2.6 part 2). A tier is a contract about *how much help* a project gives —
 * enforced for content (loader issues), for the engine (hints, solution reveal, XP) and shown in the UI.
 *
 *   guided       step by step: visible tests in every milestone, all three hint tiers, reveal allowed
 *   semi-guided  milestones, but ≥ 40 % hidden tests, at most two hints (no blueprint), no reveal
 *   independent  the specification is all you get: no hints, a starter without code, ≥ 60 % hidden, no reveal
 *   capstone     a multi-file program with ≥ 3 sequential milestones, ≥ 50 % hidden, one nudge at most, no reveal
 */
import type { CodeChallenge } from '../content/schema';

export const PROJECT_TIERS = ['guided', 'semi-guided', 'independent', 'capstone'] as const;
export type ProjectTier = (typeof PROJECT_TIERS)[number];

export interface TierRules {
  maxHints: number;
  minHiddenShare: number;
  reveal: boolean;
  xpFactor: number;
  /** every milestone needs at least one visible test */
  visiblePerStage?: boolean;
  /** the starter may contain comments only (no functions or classes) */
  emptyStarter?: boolean;
  minStages?: number;
  sequential?: boolean;
  multiFile?: boolean;
}

export const TIER_RULES: Record<ProjectTier, TierRules> = {
  guided: { maxHints: 3, minHiddenShare: 0, reveal: true, xpFactor: 1, visiblePerStage: true },
  'semi-guided': { maxHints: 2, minHiddenShare: 0.4, reveal: false, xpFactor: 1.2 },
  independent: { maxHints: 0, minHiddenShare: 0.6, reveal: false, xpFactor: 1.5, emptyStarter: true },
  capstone: { maxHints: 1, minHiddenShare: 0.5, reveal: false, xpFactor: 2, minStages: 3, sequential: true, multiFile: true },
};

/** The tier of a project (projects without an explicit tier count as guided). */
export function tierOf(challenge: { type: string; tier?: ProjectTier | undefined }): ProjectTier | undefined {
  return challenge.type === 'project' ? (challenge.tier ?? 'guided') : undefined;
}

export function revealAllowed(challenge: { type: string; tier?: ProjectTier | undefined }): boolean {
  const tier = tierOf(challenge);
  return tier ? TIER_RULES[tier].reveal : true;
}

export function maxHintsFor(challenge: { type: string; tier?: ProjectTier | undefined; hints: string[] }): number {
  const tier = tierOf(challenge);
  return tier ? Math.min(challenge.hints.length, TIER_RULES[tier].maxHints) : challenge.hints.length;
}

const CODE_DEFINITION = /^\s*(def |class |async def |function |export (default )?(async )?function |export (default )?class |(export )?const \w+\s*=\s*(async\s*)?\(|(export )?const \w+\s*=\s*(async\s+)?function)/m;

/** Content contract of a tier; returned messages become load-time content issues. */
export function tierIssues(challenge: CodeChallenge): string[] {
  if (challenge.type !== 'project') return challenge.tier ? ['"tier" is only used by projects'] : [];
  if (!challenge.tier) return ['projects need a "tier" (guided, semi-guided, independent or capstone)'];
  const rules = TIER_RULES[challenge.tier];
  const issues: string[] = [];
  if (challenge.hints.length > rules.maxHints) issues.push(`${challenge.tier} projects allow at most ${rules.maxHints} hint(s)`);
  const hidden = challenge.tests.filter((t) => t.hidden).length;
  const share = challenge.tests.length ? hidden / challenge.tests.length : 0;
  if (share + 1e-9 < rules.minHiddenShare) issues.push(`${challenge.tier} projects need at least ${Math.round(rules.minHiddenShare * 100)} % hidden tests (has ${Math.round(share * 100)} %)`);
  if (rules.visiblePerStage) {
    for (const s of challenge.stages) {
      if (!challenge.tests.some((t) => t.stage === s.id && !t.hidden)) issues.push(`guided milestone "${s.id}" needs a visible test`);
    }
  }
  if (rules.emptyStarter) {
    for (const code of [challenge.starterCode, ...challenge.extraFiles.map((f) => f.starterCode)]) {
      if (CODE_DEFINITION.test(code)) issues.push('independent projects start without code — the starter may only contain comments');
    }
  }
  if (rules.minStages && challenge.stages.length < rules.minStages) issues.push(`${challenge.tier} projects need at least ${rules.minStages} milestones`);
  if (rules.sequential && !challenge.sequential) issues.push(`${challenge.tier} projects are sequential`);
  if (rules.multiFile && challenge.extraFiles.length === 0) issues.push(`${challenge.tier} projects consist of several files`);
  return issues;
}
