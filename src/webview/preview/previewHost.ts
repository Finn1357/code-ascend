/**
 * DEV-ONLY browser preview host (`npm run preview`). Excluded from production builds via __ASCEND_PREVIEW__.
 * Runs the real core engines against the real content pack. Code execution is NOT available in the
 * browser and is reported as such — nothing is simulated in run results.
 * `?fixture=progress` seeds a profile with some completed lessons for visual QA.
 */
import type { ClientMessage, HostMessage } from '../../shared/protocol';
import { loadPack, type FsLike } from '../../core/content/packLoader';
import { ContentRegistry, type ReviewQuestion } from '../../core/content/registry';
import { isCodeChallenge } from '../../core/content/schema';
import { GameService, gradeReviewAnswer } from '../../core/game/gameService';
import { buildReviewSession } from '../../core/learning/spacedRepetition';
import { buildAppState, buildChallengeView, buildLessonView, toReviewQuestionView } from '../../core/state/views';
import { createEmptySave } from '../../core/storage/saveData';
import type { Bridge } from '../bridge';
import type { RewardSummary } from '../../shared/viewModels';

const files = import.meta.glob('../../../content/packs/**/*', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const PACK_IDS = ['python-core', 'javascript-core', 'typescript-core'];

function packFs(packId: string): FsLike {
  const prefix = `../../../content/packs/${packId}/`;
  return {
    readText: async (rel) => {
      const text = files[prefix + rel];
      if (text === undefined) throw new Error(`missing ${rel}`);
      return text;
    },
    exists: async (rel) => files[prefix + rel] !== undefined,
  };
}

const UNAVAILABLE = 'Browser preview: code execution only runs inside VS Code.';

export async function createPreviewBridge(): Promise<Bridge> {
  const loaded = await Promise.all(PACK_IDS.map((id) => loadPack(packFs(id), 'builtin', id)));
  const registry = new ContentRegistry(
    loaded.flatMap((l) => (l.pack ? [l.pack] : [])),
    loaded.flatMap((l) => l.issues),
  );
  const game = new GameService(createEmptySave(), registry);
  const listeners = new Set<(m: HostMessage) => void>();
  let review: ReviewQuestion[] = [];
  const results: { skillId: string; correct: boolean }[] = [];
  const emit = (m: HostMessage) => setTimeout(() => listeners.forEach((l) => l(m)), 0);
  const runtime = { status: 'error' as const, sandbox: 'process' as const, message: UNAVAILABLE };
  const runtimes = { python: runtime, javascript: runtime, typescript: runtime };
  const pushState = () => emit({ type: 'state', state: buildAppState({ registry, data: game.snapshot, now: new Date(), runtimes, trusted: true, version: 'preview' }) });
  const reward = (tx: { reward: RewardSummary }) => {
    if (tx.reward.xpGained > 0 || tx.reward.achievements.length) emit({ type: 'reward', reward: tx.reward });
    if (game.profileReady) {
      const weekly = game.settleWeekly();
      if (weekly.reward.xpGained > 0) emit({ type: 'reward', reward: weekly.reward });
    }
  };

  const params = new URLSearchParams(location.search);
  if (params.get('fixture') === 'progress') {
    game.completeOnboarding({
      callsign: 'Ada',
      experience: 'beginner',
      primaryLanguage: params.get('path') === 'javascript' ? 'javascript' : params.get('path') === 'typescript' ? 'typescript' : 'python',
      goals: ['career'],
      intensity: 'focused',
      interests: ['cli'],
      uiLanguage: params.get('lang') === 'de' ? 'de' : 'en',
      storyMode: true,
      nexusPersonality: 'operator',
      skipModules: [],
    });
    for (const lesson of registry.allLessons().filter((l) => l.packId === game.snapshot.path.packId).slice(0, 3)) {
      game.openLesson(lesson.id);
      for (const block of lesson.blocks) if (block.type === 'check') game.answerCheck(lesson.id, block.id, block.answer);
      game.completeLesson(lesson.id);
    }
    game.ensureDaily();
  }
  // Visual-QA fixture only: `&solved=N` marks the first N code missions of the active course as solved
  // so trial modes can be previewed. Never used by the extension itself.
  if (params.get('solved')) {
    const n = Number(params.get('solved')) || 4;
    const picks = registry.allChallenges().filter((c) => c.packId === game.snapshot.path.packId && isCodeChallenge(c));
    for (const c of picks.slice(0, n)) {
      game.snapshot.challenges[c.id] = { runs: 1, failedRunsBeforeSolve: 0, hintsUsed: 0, revealed: false, solvedAt: new Date().toISOString(), solo: true, bestPassed: 0, totalTests: 0, stagesCleared: [], bonuses: [], answerAttempts: 0 };
    }
  }
  // Visual-QA fixture only: `&due=1` makes every learned skill due for Memory Sync.
  if (params.get('due')) {
    for (const c of Object.values(game.snapshot.competence)) if (c.box >= 0) c.nextReviewAt = new Date(Date.now() - 60_000).toISOString();
  }
  if (game.profileReady) game.settleWeekly();
  if (params.get('theme')) game.snapshot.preferences.theme = params.get('theme')!;

  const handle = (msg: ClientMessage) => {
    try {
      switch (msg.type) {
        case 'ready':
          pushState();
          return;
        case 'intro.seen':
          game.markIntroSeen();
          break;
        case 'onboarding.complete':
          game.completeOnboarding(msg.input);
          game.startSession();
          game.ensureDaily();
          break;
        case 'lesson.get': {
          game.openLesson(msg.lessonId);
          const lesson = registry.lesson(msg.lessonId);
          if (lesson) emit({ type: 'lesson.data', lesson: buildLessonView(registry, game.snapshot, lesson) });
          break;
        }
        case 'lesson.check': {
          const r = game.answerCheck(msg.lessonId, msg.checkId, msg.answer).result;
          emit({ type: 'lesson.checkResult', lessonId: msg.lessonId, checkId: msg.checkId, correct: r.correct, explanation: r.explanation, ...(r.correctAnswer ? { correctAnswer: r.correctAnswer } : {}) });
          break;
        }
        case 'lesson.complete': {
          reward(game.completeLesson(msg.lessonId));
          const lesson = registry.lesson(msg.lessonId);
          if (lesson) emit({ type: 'lesson.data', lesson: buildLessonView(registry, game.snapshot, lesson) });
          break;
        }
        case 'challenge.open':
        case 'challenge.get': {
          if (msg.type === 'challenge.open') game.openChallenge(msg.challengeId);
          const c = registry.challenge(msg.challengeId);
          if (c) emit({ type: 'challenge.data', challenge: buildChallengeView(registry, game.snapshot, c, { now: new Date(), filePath: '(preview — files open inside VS Code)' }) });
          break;
        }
        case 'challenge.hint':
          game.useHint(msg.challengeId);
          handle({ type: 'challenge.get', challengeId: msg.challengeId });
          break;
        case 'challenge.reveal':
          game.revealSolution(msg.challengeId);
          handle({ type: 'challenge.get', challengeId: msg.challengeId });
          break;
        case 'challenge.predict': {
          const tx = game.answerPredict(msg.challengeId, msg.answer);
          reward(tx);
          emit({ type: 'answer.result', challengeId: msg.challengeId, correct: tx.result.correct });
          handle({ type: 'challenge.get', challengeId: msg.challengeId });
          break;
        }
        case 'challenge.quiz': {
          const tx = game.answerQuiz(msg.challengeId, msg.answers);
          reward(tx);
          emit({ type: 'answer.result', challengeId: msg.challengeId, correct: tx.result.correct, perQuestion: tx.result.perQuestion });
          handle({ type: 'challenge.get', challengeId: msg.challengeId });
          break;
        }
        case 'challenge.runTests':
          emit({
            type: 'test.result',
            result: { challengeId: msg.challengeId, status: 'unavailable', passed: 0, total: 0, durationMs: 0, tests: [], quality: [], bonuses: [], stages: [], solved: false, newlySolved: false, message: UNAVAILABLE },
          });
          return;
        case 'code.run':
          emit({ type: 'run.output', output: { target: msg.target.kind === 'lesson' ? `lesson:${msg.target.lessonId}#${msg.target.blockId}` : msg.target.kind === 'challenge' ? `challenge:${msg.target.challengeId}` : `sandbox:${msg.target.language ?? 'python'}`, stdout: '', durationMs: 0, timedOut: false, truncated: false, unavailable: UNAVAILABLE } });
          return;
        case 'review.start':
          review = buildReviewSession(game.snapshot, registry, new Date(), true);
          results.length = 0;
          emit({ type: 'review.session', questions: review.map((q) => toReviewQuestionView(registry, q)) });
          return;
        case 'review.answer': {
          const q = review.find((x) => x.id === msg.questionId);
          if (!q) return;
          const correct = gradeReviewAnswer(q, msg.answer, msg.text);
          results.push({ skillId: q.skillId, correct });
          emit({ type: 'review.result', questionId: q.id, correct, explanation: q.explanation, answer: q.answer, ...(q.kind === 'predict' ? { expected: q.expected ?? '' } : {}) });
          return;
        }
        case 'review.finish':
          reward(game.finishReview(results));
          break;
        case 'prefs.update':
          game.updatePreferences(msg.patch);
          break;
        case 'profile.update':
          game.updateProfile(msg.patch);
          break;
        case 'theme.unlock':
          game.unlockTheme(msg.themeId);
          break;
        case 'module.skip':
          game.setModuleSkipped(msg.packId, msg.moduleId, msg.skip);
          break;
        case 'path.select':
          game.selectPath(msg.packId);
          game.ensureDaily();
          break;
        case 'easterEgg':
          reward(game.recordEasterEgg(msg.eggId));
          break;
        case 'challenge.review': {
          const tx = game.answerReview(msg.challengeId, msg.marks, msg.answer);
          reward(tx);
          emit({ type: 'answer.result', challengeId: msg.challengeId, correct: tx.result.correct, review: tx.result.feedback });
          handle({ type: 'challenge.get', challengeId: msg.challengeId });
          break;
        }
        case 'specialization.select':
          game.chooseSpecialization(msg.packId, msg.specId);
          break;
        case 'trial.start':
          game.startTrial(msg.mode, msg.challengeId);
          emit({ type: 'navigate', route: `challenge/${msg.challengeId}` });
          handle({ type: 'challenge.get', challengeId: msg.challengeId });
          break;
        case 'trial.abandon': {
          const id = game.abandonTrial().result;
          if (id) handle({ type: 'challenge.get', challengeId: id });
          break;
        }
        case 'panel.open':
          if (msg.route) emit({ type: 'navigate', route: msg.route });
          return;
        default:
          emit({ type: 'toast', level: 'info', message: `Preview: "${msg.type}" is only available inside VS Code.` });
          return;
      }
      pushState();
    } catch (err) {
      emit({ type: 'toast', level: 'warning', message: (err as Error).message });
    }
  };

  return {
    post: (m) => handle(m),
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getState: () => undefined,
    setState: () => undefined,
  };
}
