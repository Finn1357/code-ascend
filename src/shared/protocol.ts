/**
 * Webview ⇄ host message protocol.
 * Client (webview → host) messages are validated with zod on the host: the webview is treated as untrusted input.
 */
import { z } from 'zod';
import { LANGUAGES } from '../core/content/languages';
import { REVIEW_CATEGORIES } from '../core/content/schema';
import {
  EXPERIENCE_LEVELS,
  GOALS,
  INTENSITIES,
  INTERESTS,
  NEXUS_PERSONALITIES,
  TRIAL_MODES,
  UI_LANGUAGES,
} from '../core/storage/constants';
import type {
  AppState,
  ChallengeView,
  LessonView,
  ReviewFeedbackView,
  ReviewQuestionView,
  RewardSummary,
  RunOutputView,
  TestRunView,
} from './viewModels';

const id = z.string().min(1).max(200);
const answerIndices = z.array(z.number().int().min(0).max(50)).max(20);

export const PreferencesPatchSchema = z
  .object({
    theme: z.string().max(40),
    storyMode: z.boolean(),
    nexusEnabled: z.boolean(),
    nexusPersonality: z.enum(NEXUS_PERSONALITIES),
    sound: z.boolean(),
    motion: z.enum(['system', 'reduce', 'full']),
    showStreak: z.boolean(),
    uiLanguage: z.enum(UI_LANGUAGES),
  })
  .partial()
  .strict();
export type PreferencesPatch = z.infer<typeof PreferencesPatchSchema>;

export const OnboardingInputSchema = z
  .object({
    callsign: z.string().trim().min(1).max(24),
    experience: z.enum(EXPERIENCE_LEVELS),
    primaryLanguage: z.enum(LANGUAGES),
    goals: z.array(z.enum(GOALS)).max(GOALS.length),
    intensity: z.enum(INTENSITIES),
    interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length),
    uiLanguage: z.enum(UI_LANGUAGES),
    storyMode: z.boolean(),
    nexusPersonality: z.enum(NEXUS_PERSONALITIES),
    skipModules: z.array(id).max(20),
  })
  .strict();
export type OnboardingInput = z.infer<typeof OnboardingInputSchema>;

export const ProfilePatchSchema = z
  .object({
    callsign: z.string().trim().min(1).max(24),
    goals: z.array(z.enum(GOALS)).max(GOALS.length),
    intensity: z.enum(INTENSITIES),
    interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length),
    experience: z.enum(EXPERIENCE_LEVELS),
  })
  .partial()
  .strict();

const runTarget = z.discriminatedUnion('kind', [
  // `code`: an edited version of the block (lesson experiments, since 0.9.0) — runs like sandbox code
  z.object({ kind: z.literal('lesson'), lessonId: id, blockId: id, code: z.string().max(20000).optional() }),
  z.object({ kind: z.literal('challenge'), challengeId: id, stdin: z.string().max(10000).optional() }),
  z.object({ kind: z.literal('sandbox'), language: z.enum(LANGUAGES).optional(), stdin: z.string().max(10000).optional() }),
]);
export type RunTarget = z.infer<typeof runTarget>;

export const ClientMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready') }),
  z.object({ type: z.literal('intro.seen') }),
  z.object({ type: z.literal('onboarding.complete'), input: OnboardingInputSchema }),
  z.object({ type: z.literal('lesson.get'), lessonId: id }),
  z.object({ type: z.literal('lesson.check'), lessonId: id, checkId: id, answer: answerIndices }),
  z.object({ type: z.literal('lesson.complete'), lessonId: id }),
  z.object({ type: z.literal('code.run'), target: runTarget }),
  z.object({ type: z.literal('run.cancel') }),
  z.object({ type: z.literal('challenge.get'), challengeId: id }),
  z.object({ type: z.literal('challenge.open'), challengeId: id }),
  z.object({ type: z.literal('challenge.openFile'), challengeId: id, name: z.string().min(1).max(120) }),
  z.object({ type: z.literal('challenge.runTests'), challengeId: id }),
  z.object({ type: z.literal('challenge.hint'), challengeId: id }),
  z.object({ type: z.literal('challenge.reveal'), challengeId: id }),
  z.object({ type: z.literal('challenge.reset'), challengeId: id }),
  z.object({ type: z.literal('challenge.predict'), challengeId: id, answer: z.string().max(5000) }),
  z.object({
    type: z.literal('challenge.quiz'),
    challengeId: id,
    answers: z.record(id, answerIndices),
  }),
  z.object({
    type: z.literal('challenge.review'),
    challengeId: id,
    marks: z.array(z.object({ line: z.number().int().min(1).max(2000), category: z.enum(REVIEW_CATEGORIES) }).strict()).max(60),
    answer: answerIndices.optional(),
  }),
  z.object({ type: z.literal('project.export'), challengeId: id }),
  z.object({ type: z.literal('trial.start'), mode: z.enum(TRIAL_MODES), challengeId: id }),
  z.object({ type: z.literal('trial.abandon') }),
  z.object({ type: z.literal('review.start') }),
  z.object({ type: z.literal('review.answer'), questionId: id, answer: answerIndices, text: z.string().max(5000).optional() }),
  z.object({ type: z.literal('review.finish') }),
  z.object({ type: z.literal('module.skip'), packId: id, moduleId: id, skip: z.boolean() }),
  z.object({ type: z.literal('path.select'), packId: id }),
  z.object({ type: z.literal('specialization.select'), packId: id, specId: id.nullable() }),
  z.object({ type: z.literal('prefs.update'), patch: PreferencesPatchSchema }),
  z.object({ type: z.literal('profile.update'), patch: ProfilePatchSchema }),
  z.object({ type: z.literal('theme.unlock'), themeId: z.string().max(40) }),
  z.object({ type: z.literal('data.export') }),
  z.object({ type: z.literal('data.import') }),
  z.object({ type: z.literal('data.delete') }),
  z.object({ type: z.literal('sandbox.open'), language: z.enum(LANGUAGES).optional() }),
  z.object({ type: z.literal('runtime.recheck') }),
  z.object({ type: z.literal('trust.manage') }),
  z.object({ type: z.literal('easterEgg'), eggId: z.enum(['konami', 'logo']) }),
  z.object({ type: z.literal('openExternal'), url: z.string().url().max(500) }),
  z.object({ type: z.literal('panel.open'), route: z.string().max(200).optional() }),
]);
export type ClientMessage = z.infer<typeof ClientMessageSchema>;

export type HostMessage =
  | { type: 'state'; state: AppState }
  | { type: 'navigate'; route: string }
  | { type: 'lesson.data'; lesson: LessonView }
  | {
      type: 'lesson.checkResult';
      lessonId: string;
      checkId: string;
      correct: boolean;
      explanation: string;
      correctAnswer?: number[];
    }
  | { type: 'challenge.data'; challenge: ChallengeView }
  | { type: 'run.started'; target: string; label: string }
  | { type: 'run.output'; output: RunOutputView }
  | { type: 'test.result'; result: TestRunView }
  | {
      type: 'answer.result';
      challengeId: string;
      correct: boolean;
      perQuestion?: Record<string, { correct: boolean; explanation: string; answer: number[] }>;
      review?: ReviewFeedbackView;
      actualOutput?: string;
      expected?: string;
      explanation?: string;
    }
  | { type: 'review.session'; questions: ReviewQuestionView[] }
  | { type: 'review.result'; questionId: string; correct: boolean; explanation: string; answer: number[]; expected?: string }
  | { type: 'reward'; reward: RewardSummary }
  | { type: 'nexus'; line: string; mood: 'neutral' | 'success' | 'fail' | 'info' }
  | { type: 'toast'; level: 'info' | 'warning' | 'error' | 'success'; message: string }
  | { type: 'busy'; busy: boolean; label?: string };

export const ALLOWED_EXTERNAL_HOSTS = [
  'www.python.org',
  'python.org',
  'docs.python.org',
  'nodejs.org',
  'adoptium.net',
  'docs.oracle.com',
  'developer.mozilla.org',
  'code.visualstudio.com',
];

export function isAllowedExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && ALLOWED_EXTERNAL_HOSTS.includes(parsed.hostname);
  } catch {
    return false;
  }
}
