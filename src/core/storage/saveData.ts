/**
 * Versioned save-data model. Levels, ranks and node states are derived, never stored.
 */
import { z } from 'zod';
import { EXPERIENCE_LEVELS, GOALS, INTENSITIES, INTERESTS, NEXUS_PERSONALITIES, TRIAL_MODES, UI_LANGUAGES } from './constants';

export const SAVE_VERSION = 1;

export {
  EXPERIENCE_LEVELS,
  GOALS,
  INTENSITIES,
  INTERESTS,
  NEXUS_PERSONALITIES,
  TRIAL_MODES,
  UI_LANGUAGES,
  type NexusPersonality,
  type TrialMode,
  type UiLanguage,
} from './constants';

export const PreferencesSchema = z.object({
  theme: z.string().default('void'),
  storyMode: z.boolean().default(true),
  nexusEnabled: z.boolean().default(true),
  nexusPersonality: z.enum(NEXUS_PERSONALITIES).default('operator'),
  sound: z.boolean().default(false),
  motion: z.enum(['system', 'reduce', 'full']).default('system'),
  showStreak: z.boolean().default(false),
  introSeen: z.boolean().default(false),
  uiLanguage: z.enum(UI_LANGUAGES).default('en'),
});
export type Preferences = z.infer<typeof PreferencesSchema>;

export const ProfileSchema = z.object({
  callsign: z.string().trim().min(1).max(24),
  createdAt: z.string(),
  experience: z.enum(EXPERIENCE_LEVELS),
  primaryLanguage: z.string().default('python'),
  goals: z.array(z.enum(GOALS)).default([]),
  intensity: z.enum(INTENSITIES),
  interests: z.array(z.enum(INTERESTS)).default([]),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const XpEntrySchema = z.object({
  key: z.string().min(1),
  amount: z.number().int(),
  reason: z.string(),
  at: z.string(),
});
export type XpEntry = z.infer<typeof XpEntrySchema>;

export const LessonProgressSchema = z.object({
  openedAt: z.string(),
  completedAt: z.string().optional(),
  checks: z.record(z.string(), z.object({ correct: z.boolean(), attempts: z.number().int().nonnegative() })).default({}),
});
export type LessonProgress = z.infer<typeof LessonProgressSchema>;

export const ChallengeProgressSchema = z.object({
  openedAt: z.string().optional(),
  runs: z.number().int().nonnegative().default(0),
  failedRunsBeforeSolve: z.number().int().nonnegative().default(0),
  hintsUsed: z.number().int().min(0).max(3).default(0),
  revealed: z.boolean().default(false),
  solvedAt: z.string().optional(),
  solo: z.boolean().optional(),
  bestPassed: z.number().int().nonnegative().default(0),
  totalTests: z.number().int().nonnegative().default(0),
  stagesCleared: z.array(z.string()).default([]),
  bonuses: z.array(z.string()).default([]),
  firstRunAt: z.string().optional(),
  lastRunAt: z.string().optional(),
  answerAttempts: z.number().int().nonnegative().default(0),
  correctFirstTry: z.boolean().optional(),
  lastHp: z.number().nonnegative().optional(),
  defeatMs: z.number().nonnegative().optional(),
});
export type ChallengeProgress = z.infer<typeof ChallengeProgressSchema>;

/** Optional replay trials of an already solved mission (milestone 2.3). */
export const TrialRecordSchema = z.object({
  speedrun: z
    .object({
      bestMs: z.number().nonnegative(),
      firstMs: z.number().nonnegative(),
      lastMs: z.number().nonnegative(),
      runs: z.number().int().nonnegative(),
      improvements: z.number().int().nonnegative().default(0),
      bestAt: z.string(),
      /** last finished run (for Weekly Ops) */
      lastAt: z.string().optional(),
    })
    .optional(),
  nightmare: z
    .object({
      clearedAt: z.string(),
      clears: z.number().int().nonnegative(),
      /** fewest test runs needed for a clear */
      bestRuns: z.number().int().nonnegative(),
      lastAt: z.string().optional(),
    })
    .optional(),
});
export type TrialRecord = z.infer<typeof TrialRecordSchema>;

export const ActiveTrialSchema = z.object({
  mode: z.enum(TRIAL_MODES),
  challengeId: z.string(),
  startedAt: z.string(),
  runs: z.number().int().nonnegative().default(0),
});
export type ActiveTrial = z.infer<typeof ActiveTrialSchema>;

export const EvidenceSchema = z.object({ level: z.number().int().min(0).max(5), source: z.string(), at: z.string() });

export const SkillCompetenceSchema = z.object({
  level: z.number().int().min(0).max(5).default(0),
  evidence: z.array(EvidenceSchema).default([]),
  /** Leitner box index; -1 = not scheduled yet */
  box: z.number().int().min(-1).default(-1),
  nextReviewAt: z.string().optional(),
  reviewsPassed: z.number().int().nonnegative().default(0),
  /** when each competence level was first reached (milestone 2.5; older saves derive it from `evidence`) */
  levelUps: z.array(z.object({ level: z.number().int().min(1).max(5), at: z.string() })).default([]),
});
export type SkillCompetence = z.infer<typeof SkillCompetenceSchema>;

export const StatsSchema = z.object({
  runs: z.number().int().nonnegative().default(0),
  successfulRuns: z.number().int().nonnegative().default(0),
  testRuns: z.number().int().nonnegative().default(0),
  testsPassed: z.array(z.string()).default([]),
  bugsFixed: z.number().int().nonnegative().default(0),
  soloSolves: z.number().int().nonnegative().default(0),
  hintsUsed: z.number().int().nonnegative().default(0),
  reviewsDone: z.number().int().nonnegative().default(0),
  predictFirstTry: z.number().int().nonnegative().default(0),
  bonusesCompleted: z.number().int().nonnegative().default(0),
  refactorsClean: z.number().int().nonnegative().default(0),
  /** bugs spotted in code-review / debugging-detective missions */
  bugsFound: z.number().int().nonnegative().default(0),
});
export type Stats = z.infer<typeof StatsSchema>;

export const SaveDataSchema = z.object({
  schemaVersion: z.literal(SAVE_VERSION),
  profile: ProfileSchema.nullable().default(null),
  preferences: PreferencesSchema.default(PreferencesSchema.parse({})),
  path: z
    .object({
      packId: z.string().default('python-core'),
      skippedModules: z.array(z.string()).default([]),
      testedOutModules: z.array(z.string()).default([]),
    })
    .default({ packId: 'python-core', skippedModules: [], testedOutModules: [] }),
  ledger: z.array(XpEntrySchema).default([]),
  lessons: z.record(z.string(), LessonProgressSchema).default({}),
  challenges: z.record(z.string(), ChallengeProgressSchema).default({}),
  competence: z.record(z.string(), SkillCompetenceSchema).default({}),
  achievements: z.record(z.string(), z.string()).default({}),
  unlocks: z
    .object({ themes: z.array(z.string()).default([]), spentSkillPoints: z.number().int().nonnegative().default(0) })
    .default({ themes: [], spentSkillPoints: 0 }),
  stats: StatsSchema.default(StatsSchema.parse({})),
  bests: z
    .object({
      longestSoloChain: z.number().int().nonnegative().default(0),
      currentSoloChain: z.number().int().nonnegative().default(0),
      fastestBossMs: z.number().nonnegative().optional(),
      hardestSolo: z.number().int().nonnegative().default(0),
    })
    .default({ longestSoloChain: 0, currentSoloChain: 0, hardestSolo: 0 }),
  activity: z
    .object({
      firstSeenAt: z.string().optional(),
      lastActiveAt: z.string().optional(),
      previousActiveAt: z.string().optional(),
      days: z.array(z.string()).default([]),
      comebackAt: z.string().optional(),
      /** estimated active time per local day: gaps between actions up to ACTIVE_GAP_MS count */
      activeSeconds: z.record(z.string(), z.number().nonnegative()).default({}),
      lastEventAt: z.string().optional(),
    })
    .default({ days: [], activeSeconds: {} }),
  portfolio: z
    .array(
      z.object({
        challengeId: z.string(),
        title: z.string(),
        completedAt: z.string(),
        skills: z.array(z.string()),
        exportedTo: z.string().optional(),
      }),
    )
    .default([]),
  easterEggs: z.array(z.string()).default([]),
  /** today's voluntary daily pick, persisted so it stays stable for the whole day */
  daily: z.object({ date: z.string(), challengeId: z.string() }).optional(),
  /** personal records of Speed Run / Nightmare trials, per challenge */
  trials: z.record(z.string(), TrialRecordSchema).default({}),
  /** the trial currently running (at most one) */
  activeTrial: ActiveTrialSchema.optional(),
  /** this week's Weekly Ops pick, persisted so it stays stable for the whole week */
  weekly: z.object({ week: z.string(), objectives: z.array(z.string()) }).optional(),
  /** chosen specialisation per course (pack id → specialisation id) */
  specializations: z.record(z.string(), z.string()).default({}),
});
export type SaveData = z.infer<typeof SaveDataSchema>;

/**
 * zod reuses the same object for every `.default(...)` value, so parsed saves would share nested
 * defaults (activity, stats, preferences …). Every save handed out is therefore a deep copy.
 */
export function createEmptySave(): SaveData {
  return structuredClone(SaveDataSchema.parse({ schemaVersion: SAVE_VERSION }));
}

export class SaveVersionError extends Error {}

/**
 * Migrates any known older save format to the current version.
 * Each step is a pure function `vN -> vN+1`.
 */
const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {
  // 1: (raw) => ({ ...raw, schemaVersion: 2, ... })  — first migration will land here.
};

export function migrateSave(raw: unknown): SaveData {
  if (typeof raw !== 'object' || raw === null) throw new SaveVersionError('save data is not an object');
  let data = raw as Record<string, unknown>;
  let version = typeof data.schemaVersion === 'number' ? data.schemaVersion : 0;
  if (version === 0) {
    data = { ...data, schemaVersion: 1 };
    version = 1;
  }
  if (version > SAVE_VERSION) {
    throw new SaveVersionError(`save was created by a newer version of CODE//ASCEND (format v${version})`);
  }
  while (version < SAVE_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new SaveVersionError(`no migration from v${version}`);
    data = step(data);
    version++;
  }
  return structuredClone(SaveDataSchema.parse(data));
}
