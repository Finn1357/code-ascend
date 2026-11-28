/**
 * Webview store. A projection of host state plus per-view detail caches. Never the source of truth.
 */
import { useSyncExternalStore } from 'react';
import type { HostMessage } from '../shared/protocol';
import type {
  AppState,
  ChallengeView,
  LessonView,
  ReviewQuestionView,
  RewardSummary,
  RunOutputView,
  TestRunView,
} from '../shared/viewModels';
import { bridge } from './bridge';
import { playSound } from './sound';

export interface CheckResult {
  correct: boolean;
  explanation: string;
  correctAnswer?: number[];
}

export type AnswerResult = Extract<HostMessage, { type: 'answer.result' }>;

export interface UiState {
  app: AppState | null;
  route: string;
  lessons: Record<string, LessonView>;
  challenges: Record<string, ChallengeView>;
  checkResults: Record<string, CheckResult>;
  testResults: Record<string, TestRunView>;
  runOutputs: Record<string, RunOutputView>;
  answers: Record<string, AnswerResult>;
  review: { questions: ReviewQuestionView[]; results: Record<string, { correct: boolean; explanation: string; answer: number[]; expected?: string }> } | null;
  rewards: RewardSummary[];
  nexus: { line: string; mood: string; at: number } | null;
  toasts: { id: number; level: 'info' | 'warning' | 'error' | 'success'; message: string }[];
  busy: { busy: boolean; label?: string };
  running: string | null;
}

let state: UiState = {
  app: null,
  route: 'home',
  lessons: {},
  challenges: {},
  checkResults: {},
  testResults: {},
  runOutputs: {},
  answers: {},
  review: null,
  rewards: [],
  nexus: null,
  toasts: [],
  busy: { busy: false },
  running: null,
};

const listeners = new Set<() => void>();
let toastId = 0;

export function getState(): UiState {
  return state;
}

export function setState(patch: Partial<UiState> | ((s: UiState) => Partial<UiState>)): void {
  const next = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...next };
  for (const l of listeners) l();
}

export function useStore<T>(selector: (s: UiState) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => selector(state),
  );
}

export function navigate(route: string): void {
  setState({ route });
  try {
    bridge().setState({ route });
  } catch {
    /* preview */
  }
  window.scrollTo({ top: 0 });
}

export function toast(level: UiState['toasts'][number]['level'], message: string): void {
  const id = ++toastId;
  setState((s) => ({ toasts: [...s.toasts, { id, level, message }].slice(-4) }));
  window.setTimeout(() => setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 6000);
}

export function dismissReward(): void {
  setState((s) => ({ rewards: s.rewards.slice(1) }));
}

export function handleHostMessage(message: HostMessage): void {
  switch (message.type) {
    case 'state':
      setState({ app: message.state });
      break;
    case 'navigate':
      navigate(message.route);
      break;
    case 'lesson.data':
      setState((s) => ({ lessons: { ...s.lessons, [message.lesson.id]: message.lesson } }));
      break;
    case 'lesson.checkResult':
      setState((s) => ({
        checkResults: {
          ...s.checkResults,
          [`${message.lessonId}#${message.checkId}`]: {
            correct: message.correct,
            explanation: message.explanation,
            ...(message.correctAnswer ? { correctAnswer: message.correctAnswer } : {}),
          },
        },
      }));
      playSound(message.correct ? 'success' : 'error');
      break;
    case 'challenge.data':
      setState((s) => ({ challenges: { ...s.challenges, [message.challenge.id]: message.challenge } }));
      break;
    case 'run.started':
      setState({ running: message.target });
      break;
    case 'run.output':
      setState((s) => ({ runOutputs: { ...s.runOutputs, [message.output.target]: message.output }, running: null }));
      break;
    case 'test.result':
      setState((s) => ({ testResults: { ...s.testResults, [message.result.challengeId]: message.result }, running: null }));
      playSound(message.result.solved ? 'success' : message.result.status === 'unavailable' ? 'click' : 'error');
      break;
    case 'answer.result':
      setState((s) => ({ answers: { ...s.answers, [message.challengeId]: message } }));
      playSound(message.correct ? 'success' : 'error');
      break;
    case 'review.session':
      setState({ review: { questions: message.questions, results: {} } });
      break;
    case 'review.result':
      setState((s) =>
        s.review
          ? {
              review: {
                ...s.review,
                results: {
                  ...s.review.results,
                  [message.questionId]: {
                    correct: message.correct,
                    explanation: message.explanation,
                    answer: message.answer,
                    ...(message.expected !== undefined ? { expected: message.expected } : {}),
                  },
                },
              },
            }
          : {},
      );
      playSound(message.correct ? 'success' : 'error');
      break;
    case 'reward':
      setState((s) => ({ rewards: [...s.rewards, message.reward] }));
      playSound(message.reward.levelAfter > message.reward.levelBefore ? 'levelup' : 'reward');
      break;
    case 'nexus':
      setState({ nexus: { line: message.line, mood: message.mood, at: Date.now() } });
      break;
    case 'toast':
      toast(message.level, message.message);
      break;
    case 'busy':
      setState({ busy: { busy: message.busy, ...(message.label ? { label: message.label } : {}) }, ...(message.busy ? {} : { running: null }) });
      break;
  }
}
