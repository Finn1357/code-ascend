/**
 * Content schemas (v1). Executable source of truth for CONTENT_SCHEMA.md.
 * Pure: no Node or VS Code APIs.
 */
import { z } from 'zod';
import { LANGUAGES, type LanguageId } from './languages';

export const CONTENT_SCHEMA_VERSION = 1;

const kebabId = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be kebab-case');
const skillId = z.string().regex(/^[a-z0-9]+(?:\.[a-z0-9-]+)+$/, 'must look like "py.loops" or "core.debugging"');
const markdown = z.string().min(1);

export const PackManifestSchema = z.object({
  schemaVersion: z.literal(CONTENT_SCHEMA_VERSION),
  id: kebabId,
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  title: z.string().min(1),
  description: z.string().min(1),
  language: z.enum(LANGUAGES),
  locale: z.string().min(2).default('en'),
  runtime: z.record(z.string(), z.string()).default({}),
  modules: z.array(z.string().min(1)).min(1),
  skillTree: z.string().min(1),
});
export type PackManifest = z.infer<typeof PackManifestSchema>;

export const SkillNodeSchema = z.object({
  id: skillId,
  title: z.string().min(1),
  description: z.string().min(1),
  kind: z.enum(['skill', 'boss', 'project']).default('skill'),
  icon: z.string().default('node'),
  position: z.object({ x: z.number(), y: z.number() }),
  requires: z.array(skillId).default([]),
});
export type SkillNodeDef = z.infer<typeof SkillNodeSchema>;

/** A focus area inside one skill tree (milestone 2.4): a named group of nodes the learner can choose to prioritise. */
export const SpecializationSchema = z.object({
  id: kebabId,
  title: z.string().min(1),
  description: z.string().min(1),
  icon: z.string().default('star'),
  nodes: z.array(skillId).min(2),
});
export type SpecializationDef = z.infer<typeof SpecializationSchema>;

export const SkillTreeSchema = z.object({
  id: kebabId,
  title: z.string().min(1),
  nodes: z.array(SkillNodeSchema).min(1),
  specializations: z.array(SpecializationSchema).default([]),
});
export type SkillTreeDef = z.infer<typeof SkillTreeSchema>;

const itemRef = z.string().regex(/^(lesson|challenge):[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be "lesson:<id>" or "challenge:<id>"');

export const ModuleSchema = z.object({
  id: kebabId,
  title: z.string().min(1),
  summary: z.string().min(1),
  items: z.array(itemRef).min(1),
  placement: z.array(itemRef).default([]),
  /**
   * Operation chain (since 0.9.0, ADR 0012): the module's missions tell one connected story. Missions stay
   * individually playable; the chain only adds the framing (codename, intro, outro) and progress.
   */
  operation: z
    .object({
      codename: z.string().regex(/^[A-Z0-9][A-Z0-9 -]{1,23}$/, 'codename: 2–24 upper-case letters, digits, spaces or dashes'),
      intro: z.string().min(1),
      outro: z.string().min(1),
    })
    .strict()
    .optional(),
});
export type ModuleDef = z.infer<typeof ModuleSchema>;
export type OperationDef = NonNullable<ModuleDef['operation']>;

// ------------------------------------------------------------------ lessons

export const LessonFrontmatterSchema = z.object({
  id: kebabId,
  title: z.string().min(1),
  skills: z.array(skillId).min(1),
  minutes: z.number().positive(),
  summary: z.string().min(1),
});

export const LessonBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('markdown'), id: z.string(), text: z.string() }),
  z.object({
    type: z.literal('code'),
    id: z.string(),
    language: z.string(),
    code: z.string(),
    runnable: z.boolean(),
    expectedOutput: z.string().optional(),
  }),
  z.object({
    type: z.literal('callout'),
    id: z.string(),
    variant: z.enum(['tip', 'warning', 'nexus', 'info', 'mistake', 'try']),
    text: z.string(),
  }),
  z.object({
    type: z.literal('breakdown'),
    id: z.string(),
    language: z.string(),
    code: z.string(),
    parts: z.array(z.object({ fragment: z.string().min(1), text: z.string().min(1) })).min(1),
    /** the code split into plain text and highlighted fragments (index into `parts`) — computed by the parser */
    segments: z.array(z.object({ text: z.string(), part: z.number().int().nonnegative().optional() })),
  }),
  z.object({
    type: z.literal('check'),
    id: z.string(),
    prompt: z.string().min(1),
    options: z.array(z.string().min(1)).min(2),
    answer: z.array(z.number().int().nonnegative()).min(1),
    explanation: z.string().min(1),
  }),
]);
export type LessonBlock = z.infer<typeof LessonBlockSchema>;
export type CheckBlock = Extract<LessonBlock, { type: 'check' }>;

// ------------------------------------------------------------------ challenges

const jsonValue: z.ZodType<unknown> = z.unknown();

const testBase = {
  id: z.string().min(1),
  name: z.string().min(1),
  hidden: z.boolean().default(false),
  stage: z.string().optional(),
  hint: z.string().optional(),
  maxMs: z.number().positive().optional(),
  timeoutMs: z.number().positive().max(20000).optional(),
};

const compare = z.enum(['exact', 'approx', 'unordered', 'text']).default('exact');

export const TestCaseSchema = z.discriminatedUnion('kind', [
  z.object({
    ...testBase,
    kind: z.literal('call'),
    function: z.string().min(1),
    args: z.array(jsonValue).default([]),
    kwargs: z.record(z.string(), jsonValue).default({}),
    expected: jsonValue,
    compare,
    tolerance: z.number().positive().optional(),
  }),
  z.object({
    ...testBase,
    kind: z.literal('expr'),
    setup: z.string().optional(),
    expr: z.string().min(1),
    expected: jsonValue,
    compare,
    tolerance: z.number().positive().optional(),
  }),
  z.object({
    ...testBase,
    kind: z.literal('stdout'),
    stdin: z.string().optional(),
    expected: z.string(),
  }),
  z.object({
    ...testBase,
    kind: z.literal('raises'),
    function: z.string().optional(),
    args: z.array(jsonValue).default([]),
    kwargs: z.record(z.string(), jsonValue).default({}),
    setup: z.string().optional(),
    expr: z.string().optional(),
    exception: z.string().min(1),
  }),
]);
export type TestCase = z.infer<typeof TestCaseSchema>;

export const QualityRuleSchema = z.discriminatedUnion('rule', [
  z.object({ rule: z.literal('forbid-node'), node: z.string().min(1), message: z.string().optional() }),
  z.object({ rule: z.literal('require-node'), node: z.string().min(1), message: z.string().optional() }),
  z.object({ rule: z.literal('forbid-call'), name: z.string().min(1), message: z.string().optional() }),
  z.object({ rule: z.literal('require-call'), name: z.string().min(1), message: z.string().optional() }),
  z.object({ rule: z.literal('require-function'), name: z.string().min(1), message: z.string().optional() }),
  z.object({ rule: z.literal('require-export'), name: z.string().min(1), message: z.string().optional() }),
  z.object({
    rule: z.literal('max-function-lines'),
    max: z.number().int().positive(),
    function: z.string().optional(),
    message: z.string().optional(),
  }),
  z.object({ rule: z.literal('max-nesting'), max: z.number().int().nonnegative(), message: z.string().optional() }),
  z.object({ rule: z.literal('no-bare-except'), message: z.string().optional() }),
  z.object({ rule: z.literal('no-var'), message: z.string().optional() }),
  z.object({ rule: z.literal('strict-equality'), message: z.string().optional() }),
  z.object({ rule: z.literal('no-empty-catch'), message: z.string().optional() }),
  z.object({ rule: z.literal('no-any'), message: z.string().optional() }),
]);
export type QualityRule = z.infer<typeof QualityRuleSchema>;
export type QualityRuleId = QualityRule['rule'];

/** Which quality rules each language's analyser understands (checked when a pack loads). */
export const QUALITY_RULES_BY_LANGUAGE: Record<LanguageId, readonly QualityRuleId[]> = {
  python: ['forbid-node', 'require-node', 'forbid-call', 'require-call', 'require-function', 'max-function-lines', 'max-nesting', 'no-bare-except'],
  javascript: [
    'forbid-node',
    'require-node',
    'forbid-call',
    'require-call',
    'require-function',
    'max-function-lines',
    'max-nesting',
    'no-var',
    'strict-equality',
    'no-empty-catch',
    'require-export',
  ],
  typescript: [
    'forbid-node',
    'require-node',
    'forbid-call',
    'require-call',
    'require-function',
    'max-function-lines',
    'max-nesting',
    'no-var',
    'strict-equality',
    'no-empty-catch',
    'no-any',
    'require-export',
  ],
  // Java (ADR 0014): checked by the Java harness — method names by reflection, calls by a source scan
  java: ['forbid-call', 'require-call', 'require-function'],
};

export const BonusObjectiveSchema = z.object({
  id: kebabId,
  title: z.string().min(1),
  xp: z.number().int().positive().default(25),
  rule: QualityRuleSchema,
});
export type BonusObjective = z.infer<typeof BonusObjectiveSchema>;

export const StageSchema = z.object({
  id: kebabId,
  title: z.string().min(1),
  briefing: z.string().min(1),
  weight: z.number().positive().default(1),
  bugs: z.number().int().nonnegative().default(0),
});
export type StageDef = z.infer<typeof StageSchema>;

const challengeBase = {
  id: kebabId,
  title: z.string().min(1),
  difficulty: z.number().int().min(1).max(5),
  minutes: z.number().positive(),
  skills: z.array(skillId).min(1),
  objective: z.string().min(1),
  briefing: markdown,
  story: z.string().optional(),
  hints: z.array(z.string().min(1)).max(3).default([]),
  explanation: markdown,
  transfer: z.boolean().default(false),
  followUp: z.array(kebabId).default([]),
  xp: z.number().int().positive().optional(),
};

export const CODE_CHALLENGE_TYPES = [
  'write-code',
  'complete-code',
  'fix-bug',
  'refactor',
  'algorithm',
  'optimize',
  'boss',
  'project',
  'test-writing',
  'broken-system',
] as const;
export type CodeChallengeType = (typeof CODE_CHALLENGE_TYPES)[number];

const ExampleSchema = z.object({ call: z.string().min(1), result: z.string() });

export const MutantSchema = z.object({
  id: kebabId,
  /** what is broken, phrased as a symptom ("Negative weights slip through") */
  title: z.string().min(1),
  file: z.string().min(1),
  hint: z.string().optional(),
  /** hidden mutants are listed without their title */
  hidden: z.boolean().default(false),
});

/** Test-writing missions: the learner writes tests; they must pass on `subject` and fail on every mutant. */
export const MutationSchema = z.object({
  /** module name the learner imports (Python) / file name of the code under test (JavaScript), without extension */
  module: z.string().regex(/^[A-Za-z_][\w-]*$/),
  subject: z.string().min(1),
  mutants: z.array(MutantSchema).min(1),
  minTests: z.number().int().positive().default(1),
});

export const CodeChallengeFileSchema = z.object({
  ...challengeBase,
  type: z.enum(CODE_CHALLENGE_TYPES),
  starter: z.string().min(1),
  solution: z.string().min(1),
  examples: z.array(ExampleSchema).default([]),
  /** required for every type except test-writing (checked by the loader) */
  tests: z.array(TestCaseSchema).default([]),
  /**
   * Further files of a multi-file mission (milestone 2.6), placed next to the main file.
   * `starter` / `solution` are file names inside the challenge folder.
   */
  files: z
    .array(z.object({ name: z.string().regex(/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/), starter: z.string().min(1), solution: z.string().min(1) }))
    .default([]),
  mutation: MutationSchema.optional(),
  /** projects only: how much help the project gives (see src/core/challenges/tiers.ts) */
  tier: z.enum(['guided', 'semi-guided', 'independent', 'capstone']).optional(),
  quality: z.array(QualityRuleSchema).default([]),
  bonus: z.array(BonusObjectiveSchema).default([]),
  bugCount: z.number().int().nonnegative().default(0),
  stages: z.array(StageSchema).default([]),
  sequential: z.boolean().default(false),
  boss: z.object({ name: z.string().min(1), hp: z.number().int().positive().default(1000) }).optional(),
  starterMustFail: z.boolean().default(true),
});

export const PredictChallengeFileSchema = z.object({
  ...challengeBase,
  type: z.literal('predict-output'),
  snippet: z.string().min(1),
  expected: z.string(),
  accept: z.array(z.string()).default([]),
});

export const QuizQuestionSchema = z.object({
  id: kebabId,
  prompt: z.string().min(1),
  code: z.string().optional(),
  options: z.array(z.string().min(1)).min(2),
  answer: z.array(z.number().int().nonnegative()).min(1),
  explanation: z.string().min(1),
});
export type QuizQuestion = z.infer<typeof QuizQuestionSchema>;

export const QuizChallengeFileSchema = z.object({
  ...challengeBase,
  type: z.literal('quiz'),
  questions: z.array(QuizQuestionSchema).min(1),
});

// ------------------------------------------------------------------ code review & debugging detective (2.3)

export const REVIEW_CATEGORIES = ['bug', 'security', 'performance', 'readability', 'error-handling'] as const;
export type ReviewCategory = (typeof REVIEW_CATEGORIES)[number];

export const ReviewFindingSchema = z.object({
  id: kebabId,
  /** 1-based snippet lines; flagging any of them counts as spotting this finding */
  lines: z.array(z.number().int().positive()).min(1),
  category: z.enum(REVIEW_CATEGORIES).default('bug'),
  /** short name, shown once the finding is spotted */
  title: z.string().min(1),
  explanation: markdown,
});
export type ReviewFinding = z.infer<typeof ReviewFindingSchema>;

const reviewFields = {
  /** the code under review (read-only for the learner) */
  snippet: z.string().min(1),
  /** corrected version, shown after solving */
  fixed: z.string().min(1),
  findings: z.array(ReviewFindingSchema).min(1),
  /** flags on lines without a finding that are still tolerated */
  maxFalsePositives: z.number().int().nonnegative().default(1),
  /** proof by real execution: every test must fail on the snippet's behaviour or pass on `fixed` (checked by test:content) */
  tests: z.array(TestCaseSchema).min(1),
};

export const CodeReviewChallengeFileSchema = z.object({
  ...challengeBase,
  ...reviewFields,
  type: z.literal('code-review'),
});

export const DetectiveEvidenceSchema = z.object({
  stdin: z.string().optional(),
  /** exactly what the snippet prints (verified against real execution) */
  stdout: z.string(),
  /** "ErrorType: message" if the snippet crashes (verified against real execution) */
  error: z.string().optional(),
});
export type DetectiveEvidence = z.infer<typeof DetectiveEvidenceSchema>;

export const DetectiveChallengeFileSchema = z.object({
  ...challengeBase,
  ...reviewFields,
  type: z.literal('debug-detective'),
  evidence: DetectiveEvidenceSchema,
  /** root-cause question answered together with the flagged lines */
  question: QuizQuestionSchema,
});

export const ChallengeFileSchema = z.union([
  CodeChallengeFileSchema,
  PredictChallengeFileSchema,
  QuizChallengeFileSchema,
  CodeReviewChallengeFileSchema,
  DetectiveChallengeFileSchema,
]);
export type ChallengeFile = z.infer<typeof ChallengeFileSchema>;

// ------------------------------------------------------------------ resolved (runtime) types

export type Trust = 'builtin' | 'external';

interface ResolvedBase {
  /** Qualified id: `<pack>:<local>` */
  id: string;
  localId: string;
  packId: string;
  moduleId: string;
  /** language of the pack this item belongs to */
  language: LanguageId;
  title: string;
  skills: string[];
}

export interface Lesson extends ResolvedBase {
  kind: 'lesson';
  minutes: number;
  summary: string;
  blocks: LessonBlock[];
}

type ChallengeCommon = Omit<z.infer<typeof CodeChallengeFileSchema>, 'id' | 'starter' | 'solution' | 'mutation'>;

export interface ResolvedMutation {
  module: string;
  subjectFile: string;
  subjectCode: string;
  mutants: { id: string; title: string; hint?: string; hidden: boolean; code: string }[];
  minTests: number;
}

export interface MissionFile {
  name: string;
  starterCode: string;
  solutionCode: string;
}

export interface CodeChallenge extends ResolvedBase, Omit<ChallengeCommon, 'title' | 'skills' | 'files'> {
  kind: 'challenge';
  starterCode: string;
  solutionCode: string;
  starterFile: string;
  mutation?: ResolvedMutation;
  /** further files next to the main file (multi-file missions) */
  extraFiles: MissionFile[];
}

export interface PredictChallenge extends ResolvedBase, Omit<z.infer<typeof PredictChallengeFileSchema>, 'id' | 'title' | 'skills' | 'snippet'> {
  kind: 'challenge';
  snippetCode: string;
}

export interface QuizChallenge extends ResolvedBase, Omit<z.infer<typeof QuizChallengeFileSchema>, 'id' | 'title' | 'skills'> {
  kind: 'challenge';
}

type ReviewFileCommon = Omit<z.infer<typeof CodeReviewChallengeFileSchema>, 'id' | 'title' | 'skills' | 'snippet' | 'fixed' | 'type'>;

/** Code review and debugging detective: the learner flags lines in a read-only snippet. */
export interface ReviewChallenge extends ResolvedBase, ReviewFileCommon {
  kind: 'challenge';
  type: 'code-review' | 'debug-detective';
  snippetFile: string;
  snippetCode: string;
  fixedCode: string;
  evidence?: DetectiveEvidence;
  question?: QuizQuestion;
}

export type Challenge = CodeChallenge | PredictChallenge | QuizChallenge | ReviewChallenge;
export type ContentItem = Lesson | Challenge;

/** Missions graded by running the learner's own file against tests. */
export function isCodeChallenge(c: Challenge): c is CodeChallenge {
  return (CODE_CHALLENGE_TYPES as readonly string[]).includes(c.type);
}

export function isReviewChallenge(c: Challenge): c is ReviewChallenge {
  return c.type === 'code-review' || c.type === 'debug-detective';
}

export interface ResolvedModule {
  id: string;
  packId: string;
  title: string;
  summary: string;
  /** qualified item ids in order */
  items: string[];
  placement: string[];
  operation?: OperationDef;
}

export interface ResolvedPack {
  manifest: PackManifest;
  trust: Trust;
  skillTree: SkillTreeDef;
  modules: ResolvedModule[];
  lessons: Lesson[];
  challenges: Challenge[];
}

export function qualify(packId: string, localId: string): string {
  return `${packId}:${localId}`;
}
