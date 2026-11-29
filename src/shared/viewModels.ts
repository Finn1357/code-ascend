/**
 * View models sent from the extension host to the webview.
 * Plain data only. Hidden-test details and unrevealed solutions never appear here.
 */
import type { LanguageId } from '../core/content/languages';
import type { ModeId, ModeKind } from '../core/modes/modes';
import type { InsightsData } from '../core/stats/insights';
import type { TrialMode } from '../core/storage/constants';
import type { Preferences, Profile } from '../core/storage/saveData';

export type NodeState = 'locked' | 'available' | 'in-progress' | 'completed' | 'mastered';
export type ItemStatus = 'locked' | 'available' | 'in-progress' | 'completed' | 'skipped';

export interface ItemSummary {
  id: string;
  kind: 'lesson' | 'challenge';
  type: string;
  title: string;
  minutes: number;
  difficulty?: number;
  skills: string[];
  status: ItemStatus;
  solo?: boolean;
  moduleId: string;
  xp?: number;
}

export interface ModuleView {
  id: string;
  packId: string;
  title: string;
  summary: string;
  items: ItemSummary[];
  done: number;
  total: number;
  skipped: boolean;
  testedOut: boolean;
  placement: string[];
  /** operation chain framing (0.9.0): the module's missions form one story */
  operation?: OperationView;
}

export interface OperationView {
  codename: string;
  intro: string;
  outro: string;
  /** missions of the chain and how many of them are solved */
  steps: number;
  restored: number;
  complete: boolean;
}

export interface PackView {
  id: string;
  title: string;
  description: string;
  language: LanguageId;
  /** the learner's path currently follows this pack */
  active: boolean;
  modules: ModuleView[];
}

export interface SkillNodeView {
  id: string;
  title: string;
  description: string;
  kind: 'skill' | 'boss' | 'project';
  icon: string;
  position: { x: number; y: number };
  requires: string[];
  state: NodeState;
  competence: number;
  mastered: boolean;
  done: number;
  total: number;
  items: string[];
  reviewsPassed: number;
  nextReviewAt?: string;
}

export interface SpecializationView {
  id: string;
  title: string;
  description: string;
  icon: string;
  nodes: string[];
  /** nodes at competence "independent" or higher */
  independent: number;
  total: number;
  complete: boolean;
  chosen: boolean;
}

export interface SkillTreeView {
  id: string;
  packId: string;
  title: string;
  nodes: SkillNodeView[];
  specializations: SpecializationView[];
}

export interface AchievementView {
  id: string;
  title: string;
  description: string;
  icon: string;
  hidden: boolean;
  unlockedAt?: string;
}

export interface ThemeView {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  cost?: number;
  unlockText?: string;
  swatch: string[];
}

export type RecommendationKind =
  | 'resume'
  | 'next'
  | 'boss'
  | 'project'
  | 'review'
  | 'comeback'
  | 'stretch'
  | 'recap'
  | 'placement'
  | 'focus'
  | 'complete';

export interface RecommendationView {
  kind: RecommendationKind;
  itemId?: string;
  title?: string;
  itemType?: string;
  minutes?: number;
  difficulty?: number;
  /** i18n key */
  reason: string;
  params?: Record<string, string | number>;
}

export interface RuntimeView {
  /** set in AppState.runtime / AppState.runtimes */
  language?: LanguageId;
  title?: string;
  status: 'unknown' | 'checking' | 'ready' | 'missing' | 'restricted' | 'error';
  version?: string;
  command?: string;
  sandbox: 'process' | 'docker';
  message?: string;
}

export interface ProgressionView {
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number;
  rank: { id: string; title: string };
  nextRank?: { id: string; title: string; minLevel: number; gateText: string; levelMet: boolean; gateMet: boolean };
  skillPoints: { earned: number; spent: number; available: number };
}

export interface StatsView {
  challengesSolved: number;
  challengesTotal: number;
  lessonsCompleted: number;
  lessonsTotal: number;
  testsPassed: number;
  bugsFixed: number;
  soloSolves: number;
  soloRate: number;
  runs: number;
  reviewsDone: number;
  hintsUsed: number;
  bossesDefeated: number;
  projectsCompleted: number;
  skillsIndependent: number;
  skillsMastered: number;
  activeDaysThisWeek: number;
  streak: number;
  longestSoloChain: number;
  hardestSolo: number;
  fastestBossMs?: number;
}

export interface PortfolioView {
  challengeId: string;
  title: string;
  completedAt: string;
  skills: string[];
  exportedTo?: string;
}

export interface ModeEntryView {
  challengeId: string;
  title: string;
  type: string;
  language: LanguageId;
  difficulty: number;
  minutes: number;
  status: ItemStatus;
  solved: boolean;
  /** trials: the mission can be started right now */
  playable?: boolean;
  bestMs?: number;
  speedRuns?: number;
  cleared?: boolean;
  bestRuns?: number;
}

export interface ModeView {
  id: ModeId;
  kind: ModeKind;
  entries: ModeEntryView[];
  /** trials: candidates that unlock once solved */
  lockedCount: number;
  /** Speed Run: XP for the first finished run of a mission */
  xp?: number;
}

export type InsightsView = InsightsData;

export interface WeeklyView {
  week: string;
  /** start of next week (ISO) */
  endsAt: string;
  objectives: { id: string; target: number; progress: number; done: boolean; xp: number; earned: boolean }[];
  allDone: boolean;
  bonusXp: number;
  bonusEarned: boolean;
}

export interface ActiveTrialView {
  mode: TrialMode;
  challengeId: string;
  title: string;
  startedAt: string;
  runs: number;
  bestMs?: number;
}

export interface TrialResultView {
  mode: TrialMode;
  completed: boolean;
  runs: number;
  elapsedMs?: number;
  bestMs?: number;
  previousBestMs?: number;
  /** beat an earlier record (time for Speed Run, fewer runs for Nightmare) */
  newBest: boolean;
  /** first completion of this trial on this mission */
  first: boolean;
}

export type QuickSessionView =
  | { budget: 5 | 15 | 30 | 60; kind: 'review'; dueSkills: number }
  | { budget: 5 | 15 | 30 | 60; kind: 'item'; item: ItemSummary }
  | { budget: 5 | 15 | 30 | 60; kind: 'none'; reason: 'nofit' | 'locked' | 'done' };

export interface CapabilityView {
  skillId: string;
  title: string;
  description: string;
  level: number;
  at: string;
}

export interface AppState {
  version: string;
  profile: Profile | null;
  preferences: Preferences;
  progression: ProgressionView;
  stats: StatsView;
  packs: PackView[];
  trees: SkillTreeView[];
  achievements: AchievementView[];
  themes: ThemeView[];
  recommendation: { primary: RecommendationView | null; alternatives: RecommendationView[] };
  daily: { challengeId: string; title: string; type: string; minutes: number; completed: boolean; xp: number } | null;
  review: { dueSkills: number; questionCount: number; nextDueAt?: string };
  comeback: { active: boolean; daysAway: number };
  activeChallenges: ItemSummary[];
  recentlySolved: ItemSummary[];
  portfolio: PortfolioView[];
  technologies: { language: string; title: string; independent: number; total: number }[];
  /** runtime of the active path's language */
  runtime: RuntimeView;
  /** one entry per installed language */
  runtimes: RuntimeView[];
  trusted: boolean;
  contentIssues: string[];
  modes: ModeView[];
  activeTrial: ActiveTrialView | null;
  /** optional weekly objectives (no streaks, nothing is lost when skipped) */
  weekly: WeeklyView | null;
  /** one suggestion per rough time budget (0.9.0) — guidance, never a timer */
  quickSessions: QuickSessionView[];
  /** the latest competence levels reached, as capabilities */
  capabilities: CapabilityView[];
  /** statistics page (milestone 2.5) */
  insights: InsightsView;
  path: {
    packId: string;
    language: LanguageId;
    title: string;
    startModule?: string;
    remainingMinutes: number;
    dailyMinutes: number;
    skippedModules: string[];
  };
}

// ------------------------------------------------------------------ detail payloads

export interface LessonCheckView {
  type: 'check';
  id: string;
  prompt: string;
  options: string[];
  multi: boolean;
}

export type LessonBlockView =
  | { type: 'markdown'; id: string; text: string }
  | { type: 'code'; id: string; language: string; code: string; runnable: boolean; expectedOutput?: string }
  | { type: 'callout'; id: string; variant: 'tip' | 'warning' | 'nexus' | 'info' | 'mistake' | 'try'; text: string }
  | { type: 'breakdown'; id: string; language: string; code: string; parts: { fragment: string; text: string }[]; segments: { text: string; part?: number }[] }
  | LessonCheckView;

export interface LessonView {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  skills: string[];
  moduleTitle: string;
  blocks: LessonBlockView[];
  progress: { completed: boolean; checks: Record<string, { correct: boolean; attempts: number; explanation?: string; answer?: number[] }> };
  next?: ItemSummary;
}

export interface TestDescriptor {
  id: string;
  name: string;
  hidden: boolean;
  stage?: string;
  /** e.g. "decode('x') → 'y'" — visible tests only */
  preview?: string;
}

export interface TestResultView {
  id: string;
  name: string;
  hidden: boolean;
  stage?: string;
  status: 'passed' | 'failed' | 'error' | 'timeout' | 'not-run' | 'locked';
  call?: string;
  expected?: string;
  actual?: string;
  message?: string;
  stdout?: string;
  error?: { type: string; message: string; line?: number | null; traceback: string };
  hint?: string;
  durationMs?: number;
}

export interface StageView {
  id: string;
  title: string;
  briefing: string;
  passed: number;
  total: number;
  cleared: boolean;
  locked: boolean;
}

export interface TestRunView {
  challengeId: string;
  status: 'passed' | 'failed' | 'syntax-error' | 'error' | 'timeout' | 'unavailable';
  passed: number;
  total: number;
  durationMs: number;
  tests: TestResultView[];
  quality: { rule: string; passed: boolean; message: string; line?: number | null }[];
  bonuses: { id: string; title: string; passed: boolean; xp: number }[];
  stages: StageView[];
  hp?: { max: number; remaining: number };
  syntax?: { type: string; message: string; line?: number | null; column?: number | null; text: string };
  solved: boolean;
  newlySolved: boolean;
  message?: string;
  /** set when this run belonged to a Speed Run / Nightmare trial */
  trial?: TrialResultView;
}

export interface ReviewFeedbackView {
  correct: boolean;
  /** findings the learner spotted (title revealed) */
  found: { id: string; title: string; lines: number[] }[];
  /** flagged lines on a real finding, but with the wrong category */
  wrongCategoryLines: number[];
  /** findings not flagged at all (count only — locations stay secret) */
  missed: number;
  falsePositives: number;
  maxFalsePositives: number;
  questionCorrect?: boolean;
}

export interface ChallengeReviewView {
  snippet: string;
  fileName: string;
  findingCount: number;
  /** categories to choose from; empty for debugging detective (every finding is a bug) */
  categories: string[];
  maxFalsePositives: number;
  evidence?: { command: string; stdin?: string; stdout: string; error?: string };
  question?: { id: string; prompt: string; code?: string; options: string[]; multi: boolean };
  /** after solving or revealing */
  findings?: { id: string; title: string; lines: number[]; category: string; explanation: string }[];
  answer?: number[];
}

export interface ChallengeTrialsView {
  active?: { mode: TrialMode; startedAt: string; runs: number };
  speedrun: { playable: boolean; blocker?: string; bestMs?: number; lastMs?: number; runs: number; xp: number; xpEarned: boolean };
  nightmare: { playable: boolean; blocker?: string; cleared: boolean; bestRuns?: number; xp: number };
}

export interface ChallengeView {
  id: string;
  type: string;
  language: LanguageId;
  title: string;
  difficulty: number;
  minutes: number;
  skills: string[];
  objective: string;
  briefing: string;
  story?: string;
  examples: { call: string; result: string }[];
  hints: { total: number; revealed: string[] };
  tests: TestDescriptor[];
  quality: { rule: string; text: string }[];
  bonus: { id: string; title: string; xp: number; achieved: boolean }[];
  stages: StageView[];
  sequential: boolean;
  boss?: { name: string; hp: number };
  xp: { base: number; solo: number };
  progress: {
    runs: number;
    solved: boolean;
    solo: boolean;
    revealed: boolean;
    hintsUsed: number;
    stagesCleared: string[];
    lastHp?: number;
    defeatMs?: number;
    answerAttempts: number;
  };
  canReveal: boolean;
  solution?: string;
  explanation?: string;
  predict?: { code: string };
  quiz?: { questions: { id: string; prompt: string; code?: string; options: string[]; multi: boolean }[] };
  filePath?: string;
  followUp: ItemSummary[];
  lastResult?: TestRunView;
  moduleTitle: string;
  /** this mission's place in an operation chain */
  operation?: { codename: string; step: number; steps: number; restored: number };
  bugCount: number;
  isDaily: boolean;
  /** Speed Run / Nightmare options; absent for missions that cannot be trials */
  trials?: ChallengeTrialsView;
  /** code review / debugging detective */
  review?: ChallengeReviewView;
  /** test writing: where the code under test lives and how many broken versions must be caught */
  mutation?: { fileName: string; mutants: number };
  /** multi-file missions: names of all mission files, main file first */
  files?: string[];
  /** projects: how much help this project gives (guided → capstone) */
  tier?: 'guided' | 'semi-guided' | 'independent' | 'capstone';
}

export interface ReviewQuestionView {
  kind: 'choice' | 'predict';
  /** predict items: language of `code` */
  language?: LanguageId;
  id: string;
  skillId: string;
  skillTitle: string;
  sourceTitle: string;
  prompt: string;
  code?: string;
  options: string[];
  multi: boolean;
}

export interface RewardSummary {
  xp: { key: string; amount: number; reason: string }[];
  xpGained: number;
  levelBefore: number;
  levelAfter: number;
  rankBefore: string;
  rankAfter: string;
  skillPointsGained: number;
  achievements: AchievementView[];
  themes: string[];
  competence: { skillId: string; title: string; before: number; after: number }[];
  nexus?: string;
}

export interface RunOutputView {
  target: string;
  stdout: string;
  error?: { type: string; message: string; line?: number | null; traceback: string };
  syntax?: { message: string; line?: number | null; column?: number | null; text: string };
  durationMs: number;
  timedOut: boolean;
  truncated: boolean;
  unavailable?: string;
  expectedOutput?: string;
  matchesExpected?: boolean;
  /** the learner ran an edited version of a lesson block (no comparison with the expected output) */
  edited?: boolean;
}
