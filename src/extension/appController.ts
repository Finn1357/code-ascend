/**
 * AppController — routes validated webview messages to core services and pushes state back.
 * Owns no game rules (those live in src/core).
 */
import * as vscode from 'vscode';
import { promises as fsp } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { concealForNightmare, evaluate, toRunView } from '../core/challenges/evaluator';
import { languageForFence, type LanguageId } from '../core/content/languages';
import { loadPacksFromDirectory } from '../core/content/nodeFs';
import { ContentRegistry, type ReviewQuestion } from '../core/content/registry';
import { isCodeChallenge, type CodeChallenge } from '../core/content/schema';
import { mutationInputFor } from '../core/execution/harnessExecutor';
import { buildStandaloneProject, mainExports, nodeRunsTypeScript } from '../core/export/standalone';
import type { ExecutionOutcome } from '../core/execution/harnessTypes';
import { GameError, GameService, gradeReviewAnswer, normalizeOutput, type Transaction } from '../core/game/gameService';
import { isComebackActive } from '../core/learning/recommendations';
import { buildReviewSession } from '../core/learning/spacedRepetition';
import { nexusLine, type NexusEvent } from '../core/nexus/nexus';
import { levelInfo, rankFor, totalXp } from '../core/progression/progression';
import { competenceSummary } from '../core/learning/competence';
import { activePathPack, buildAppState, buildChallengeView, buildLessonView, toReviewQuestionView } from '../core/state/views';
import { createEmptySave, migrateSave, type TrialMode } from '../core/storage/saveData';
import { FileStore } from '../core/storage/store';
import { ClientMessageSchema, isAllowedExternalUrl, type ClientMessage, type HostMessage, type RunTarget } from '../shared/protocol';
import type { RewardSummary, RunOutputView, TestRunView } from '../shared/viewModels';
import { ChallengeWorkspace } from './challengeWorkspace';
import { RuntimeService, RuntimeUnavailable } from './runtimeService';
import { CommandCenterPanel, SidebarProvider, type WebviewTarget } from './webviewHost';

const MOOD: Partial<Record<NexusEvent, 'neutral' | 'success' | 'fail' | 'info'>> = {
  solved: 'success',
  bossDefeat: 'success',
  bossStage: 'success',
  checkCorrect: 'success',
  predictCorrect: 'success',
  lessonComplete: 'success',
  levelUp: 'success',
  trialClear: 'success',
  reviewSolved: 'success',
  reviewMiss: 'info',
  trialRecord: 'success',
  fail: 'fail',
  syntaxError: 'fail',
  timeout: 'fail',
  checkWrong: 'fail',
  predictWrong: 'fail',
};

export class AppController implements vscode.Disposable {
  private registry = ContentRegistry.empty();
  private contentLoading: Promise<void> | undefined;
  private game: GameService;
  private readonly store: FileStore;
  readonly panel: CommandCenterPanel;
  readonly sidebar: SidebarProvider;
  readonly workspace: ChallengeWorkspace;
  readonly runtime: RuntimeService;
  private readonly statusBar: vscode.StatusBarItem;
  private readonly lastResults = new Map<string, TestRunView>();
  private review: { questions: ReviewQuestion[]; results: Map<string, { skillId: string; correct: boolean }> } | null = null;
  private runAbort: AbortController | undefined;
  private sessionStarted = false;
  private readonly disposables: vscode.Disposable[] = [];
  private readonly version: string;

  constructor(private readonly context: vscode.ExtensionContext) {
    const storage = context.globalStorageUri.fsPath;
    this.version = String((context.extension.packageJSON as { version?: string }).version ?? '0.0.0');
    this.store = new FileStore(storage);
    this.game = new GameService(createEmptySave(), this.registry);
    this.workspace = new ChallengeWorkspace(storage, vscode.workspace.getConfiguration('codeAscend').get<string>('missions.folder', ''));
    this.runtime = new RuntimeService(context.extensionPath, path.join(storage, 'runs'), () => this.pushState());
    this.panel = new CommandCenterPanel(context.extensionUri, this.onMessage);
    this.sidebar = new SidebarProvider(context.extensionUri, this.onMessage);
    this.statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
    this.statusBar.command = 'codeAscend.openCommandCenter';
    this.statusBar.name = 'CODE//ASCEND';
    this.disposables.push(
      this.workspace,
      this.statusBar,
      vscode.workspace.onDidGrantWorkspaceTrust(() => {
        this.runtime.invalidate();
        void this.runtime.detectAll(this.registry.languages());
      }),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('codeAscend.missions.folder')) {
          void vscode.window
            .showInformationMessage(
              'CODE//ASCEND uses the new mission folder after a window reload. Your progress is kept; mission files in the old folder are not moved.',
              'Reload Window',
            )
            .then((choice) => {
              if (choice === 'Reload Window') void vscode.commands.executeCommand('workbench.action.reloadWindow');
            });
        }
        if (e.affectsConfiguration('codeAscend.execution')) {
          this.runtime.invalidate();
          void this.runtime.detectAll(this.registry.languages(), true);
        }
      }),
    );
  }

  /** Read-only view of the current save data (used by integration tests). */
  get snapshot() {
    return this.game.snapshot;
  }

  /** Language of the learner's active path (used for the sandbox and runtime banners). */
  get pathLanguage(): LanguageId {
    return activePathPack(this.registry, this.game.snapshot)?.manifest.language ?? 'python';
  }

  async init(): Promise<void> {
    const outcome = await this.store.load();
    this.game.replaceData(outcome.data);
    if (outcome.recoveredFrom) {
      void vscode.window.showWarningMessage(
        `CODE//ASCEND could not read your save file (${outcome.error}). It was moved to ${outcome.recoveredFrom} and a fresh profile was started.`,
      );
    }
    this.updateStatusBar();
  }

  private ensureContent(): Promise<void> {
    this.contentLoading ??= (async () => {
      const registry = await loadPacksFromDirectory(path.join(this.context.extensionPath, 'content', 'packs'), 'builtin');
      if (registry.issues.length) {
        console.warn('[CODE//ASCEND] content issues:', registry.issues);
      }
      this.registry = registry;
      this.game.setRegistry(registry);
      this.updateStatusBar();
    })();
    return this.contentLoading;
  }

  // ---------------------------------------------------------------- messaging

  private readonly onMessage = (raw: unknown, from: WebviewTarget): void => {
    const parsed = ClientMessageSchema.safeParse(raw);
    if (!parsed.success) {
      console.warn('[CODE//ASCEND] rejected webview message', parsed.error.issues.slice(0, 3));
      return;
    }
    void this.dispatch(parsed.data, from).catch((err: unknown) => this.reportError(err, from));
  };

  private broadcast(message: HostMessage): void {
    this.panel.post(message);
    this.sidebar.post(message);
  }

  private reportError(err: unknown, from: WebviewTarget): void {
    if (err instanceof GameError) {
      from.post({ type: 'toast', level: 'warning', message: err.message });
      return;
    }
    console.error('[CODE//ASCEND]', err);
    from.post({ type: 'toast', level: 'error', message: `Something went wrong: ${(err as Error).message ?? String(err)}` });
  }

  pushState(): void {
    if (!this.contentLoading) return;
    const state = buildAppState({
      registry: this.registry,
      data: this.game.snapshot,
      now: new Date(),
      runtimes: this.runtime.statuses,
      trusted: vscode.workspace.isTrusted,
      version: this.version,
    });
    this.broadcast({ type: 'state', state });
    this.updateStatusBar();
  }

  private updateStatusBar(): void {
    const data = this.game.snapshot;
    if (!data.profile) {
      this.statusBar.text = '$(rocket) ASCEND';
      this.statusBar.tooltip = 'CODE//ASCEND — start your ascension';
    } else {
      const lv = levelInfo(totalXp(data));
      const rank = rankFor(lv.level, competenceSummary(data, this.registry)).current.title;
      this.statusBar.text = `$(pulse) Lv ${lv.level} · ${rank}`;
      this.statusBar.tooltip = `CODE//ASCEND — ${lv.xpIntoLevel}/${lv.xpForNext} XP to level ${lv.level + 1}. Click to open the Command Center.`;
    }
    this.statusBar.show();
  }

  private nexus(event: NexusEvent, target?: WebviewTarget): void {
    const data = this.game.snapshot;
    if (!data.preferences.nexusEnabled) return;
    const lv = levelInfo(totalXp(data)).level;
    const line = nexusLine(data.preferences.nexusPersonality, event, {
      name: data.profile?.callsign ?? 'Operator',
      rank: rankFor(lv, competenceSummary(data, this.registry)).current.title,
    });
    const message: HostMessage = { type: 'nexus', line, mood: MOOD[event] ?? 'neutral' };
    if (target) target.post(message);
    else this.broadcast(message);
  }

  private isMeaningful(reward: RewardSummary): boolean {
    return reward.xpGained > 0 || reward.achievements.length > 0 || reward.themes.length > 0 || reward.competence.length > 0;
  }

  private async commit<T>(tx: Transaction<T>, options: { reward?: boolean } = {}): Promise<T> {
    // Weekly Ops are settled after every action, as a separate, attributable reward.
    const weekly = this.game.profileReady ? this.game.settleWeekly() : undefined;
    await this.store.save(this.game.snapshot);
    if (options.reward !== false && this.isMeaningful(tx.reward)) {
      this.broadcast({ type: 'reward', reward: tx.reward });
      if (tx.reward.levelAfter > tx.reward.levelBefore) this.nexus('levelUp');
    }
    if (weekly && weekly.reward.xpGained > 0) {
      this.broadcast({ type: 'reward', reward: weekly.reward });
      if (weekly.reward.levelAfter > weekly.reward.levelBefore) this.nexus('levelUp');
    }
    this.pushState();
    return tx.result;
  }

  private sendChallenge(challengeId: string, target: WebviewTarget): void {
    const challenge = this.registry.challenge(challengeId);
    if (!challenge) throw new GameError('Unknown challenge.');
    const lastResult = this.lastResults.get(challengeId);
    target.post({
      type: 'challenge.data',
      challenge: buildChallengeView(this.registry, this.game.snapshot, challenge, {
        now: new Date(),
        ...(isCodeChallenge(challenge) ? { filePath: this.workspace.fileFor(challenge) } : {}),
        ...(lastResult ? { lastResult } : {}),
      }),
    });
  }

  private requireCode(challengeId: string): CodeChallenge {
    const challenge = this.registry.challenge(challengeId);
    if (!challenge || !isCodeChallenge(challenge)) throw new GameError('This mission has no code to run.');
    return challenge;
  }

  private async dispatch(msg: ClientMessage, from: WebviewTarget): Promise<void> {
    await this.ensureContent();
    switch (msg.type) {
      case 'ready': {
        if (!this.sessionStarted && this.game.snapshot.profile) {
          this.sessionStarted = true;
          const tx = this.game.startSession();
          this.game.ensureDaily();
          await this.commit(tx);
          this.nexus(tx.result.comeback ? 'comeback' : 'welcome', from);
        } else if (this.game.ensureDaily()) {
          await this.store.save(this.game.snapshot);
        }
        this.pushState();
        const unknown = this.registry.languages().filter((l) => this.runtime.status(l).status === 'unknown');
        if (unknown.length) void this.runtime.detectAll(unknown);
        return;
      }
      case 'intro.seen':
        await this.commit(this.game.markIntroSeen());
        return;
      case 'onboarding.complete': {
        await this.commit(this.game.completeOnboarding(msg.input));
        this.sessionStarted = true;
        await this.commit(this.game.startSession(), { reward: false });
        this.game.ensureDaily();
        await this.store.save(this.game.snapshot);
        this.pushState();
        this.nexus('welcome');
        return;
      }
      case 'lesson.get': {
        const lesson = this.registry.lesson(msg.lessonId);
        if (!lesson) throw new GameError('Unknown lesson.');
        await this.commit(this.game.openLesson(msg.lessonId), { reward: false });
        from.post({ type: 'lesson.data', lesson: buildLessonView(this.registry, this.game.snapshot, lesson) });
        return;
      }
      case 'lesson.check': {
        const result = await this.commit(this.game.answerCheck(msg.lessonId, msg.checkId, msg.answer), { reward: false });
        from.post({
          type: 'lesson.checkResult',
          lessonId: msg.lessonId,
          checkId: msg.checkId,
          correct: result.correct,
          explanation: result.explanation,
          ...(result.correctAnswer ? { correctAnswer: result.correctAnswer } : {}),
        });
        this.nexus(result.correct ? 'checkCorrect' : 'checkWrong', from);
        return;
      }
      case 'lesson.complete': {
        await this.commit(this.game.completeLesson(msg.lessonId));
        const lesson = this.registry.lesson(msg.lessonId);
        if (lesson) from.post({ type: 'lesson.data', lesson: buildLessonView(this.registry, this.game.snapshot, lesson) });
        this.nexus('lessonComplete', from);
        return;
      }
      case 'code.run':
        await this.runProgram(msg.target, from);
        return;
      case 'run.cancel':
        this.runAbort?.abort();
        return;
      case 'challenge.get':
        this.sendChallenge(msg.challengeId, from);
        return;
      case 'challenge.open':
        await this.openChallenge(msg.challengeId);
        return;
      case 'challenge.runTests':
        await this.runTests(msg.challengeId);
        return;
      case 'challenge.openFile': {
        // only files that belong to the mission can be opened this way
        const challenge = this.requireCode(msg.challengeId);
        await this.workspace.ensureFile(challenge);
        const file = this.workspace.filesFor(challenge).find((f) => path.basename(f) === msg.name);
        if (!file) throw new GameError('Unknown mission file.');
        await this.workspace.open(file);
        this.panel.revealBeside();
        return;
      }
      case 'challenge.hint':
        await this.commit(this.game.useHint(msg.challengeId), { reward: false });
        this.sendChallenge(msg.challengeId, from);
        this.nexus('hint', from);
        return;
      case 'challenge.reveal':
        await this.commit(this.game.revealSolution(msg.challengeId), { reward: false });
        this.sendChallenge(msg.challengeId, from);
        this.nexus('reveal', from);
        return;
      case 'challenge.reset': {
        const challenge = this.requireCode(msg.challengeId);
        const choice = await vscode.window.showWarningMessage(
          `Reset "${challenge.title}" to its starter code? Your current code in this mission file will be replaced.`,
          { modal: true },
          'Reset',
        );
        if (choice !== 'Reset') return;
        const file = await this.workspace.reset(challenge);
        this.lastResults.delete(challenge.id);
        await this.commit(this.game.resetChallenge(challenge.id), { reward: false });
        await this.workspace.open(file);
        this.panel.revealBeside();
        this.sendChallenge(challenge.id, from);
        return;
      }
      case 'challenge.predict':
        await this.answerPredict(msg.challengeId, msg.answer, from);
        return;
      case 'challenge.quiz': {
        const result = await this.commit(this.game.answerQuiz(msg.challengeId, msg.answers));
        from.post({ type: 'answer.result', challengeId: msg.challengeId, correct: result.correct, perQuestion: result.perQuestion });
        this.nexus(result.correct ? 'checkCorrect' : 'checkWrong', from);
        this.sendChallenge(msg.challengeId, from);
        return;
      }
      case 'challenge.review': {
        const result = await this.commit(this.game.answerReview(msg.challengeId, msg.marks, msg.answer));
        from.post({ type: 'answer.result', challengeId: msg.challengeId, correct: result.correct, review: result.feedback });
        this.nexus(result.correct ? 'reviewSolved' : 'reviewMiss', from);
        this.sendChallenge(msg.challengeId, from);
        return;
      }
      case 'project.export':
        await this.exportProject(msg.challengeId, from);
        return;
      case 'trial.start':
        await this.startTrial(msg.mode, msg.challengeId);
        return;
      case 'trial.abandon': {
        const id = await this.commit(this.game.abandonTrial(), { reward: false });
        if (id) {
          this.lastResults.delete(id);
          this.sendChallenge(id, from);
        }
        return;
      }
      case 'review.start': {
        const now = new Date();
        const questions = buildReviewSession(this.game.snapshot, this.registry, now, isComebackActive(this.game.snapshot, now));
        this.review = { questions, results: new Map() };
        from.post({ type: 'review.session', questions: questions.map((q) => toReviewQuestionView(this.registry, q)) });
        return;
      }
      case 'review.answer': {
        const q = this.review?.questions.find((x) => x.id === msg.questionId);
        if (!q || !this.review) throw new GameError('This review session has expired. Start a new one.');
        const correct = gradeReviewAnswer(q, msg.answer, msg.text);
        if (!this.review.results.has(q.id)) this.review.results.set(q.id, { skillId: q.skillId, correct });
        from.post({
          type: 'review.result',
          questionId: q.id,
          correct,
          explanation: q.explanation,
          answer: q.answer,
          ...(q.kind === 'predict' ? { expected: q.expected ?? '' } : {}),
        });
        return;
      }
      case 'review.finish': {
        if (!this.review) return;
        const results = [...this.review.results.values()];
        this.review = null;
        if (results.length) {
          await this.commit(this.game.finishReview(results));
          this.nexus('review', from);
        }
        return;
      }
      case 'module.skip':
        await this.commit(this.game.setModuleSkipped(msg.packId, msg.moduleId, msg.skip), { reward: false });
        return;
      case 'path.select': {
        await this.commit(this.game.selectPath(msg.packId), { reward: false });
        const language = this.pathLanguage;
        if (this.runtime.status(language).status === 'unknown') void this.runtime.detect(language);
        if (this.game.ensureDaily()) await this.store.save(this.game.snapshot);
        this.pushState();
        return;
      }
      case 'specialization.select':
        await this.commit(this.game.chooseSpecialization(msg.packId, msg.specId), { reward: false });
        return;
      case 'prefs.update':
        await this.commit(this.game.updatePreferences(msg.patch), { reward: false });
        return;
      case 'profile.update':
        await this.commit(this.game.updateProfile(msg.patch), { reward: false });
        return;
      case 'theme.unlock':
        await this.commit(this.game.unlockTheme(msg.themeId), { reward: false });
        from.post({ type: 'toast', level: 'success', message: 'Theme unlocked.' });
        return;
      case 'data.export':
        await this.exportProgress();
        return;
      case 'data.import':
        await this.importProgress();
        return;
      case 'data.delete':
        await this.deleteAllData();
        return;
      case 'sandbox.open':
        await this.openSandbox(msg.language);
        return;
      case 'runtime.recheck':
        this.runtime.invalidate();
        await this.runtime.detectAll(this.registry.languages(), true);
        return;
      case 'trust.manage':
        await vscode.commands.executeCommand('workbench.trust.manage');
        return;
      case 'easterEgg': {
        const isNew = await this.commit(this.game.recordEasterEgg(msg.eggId));
        if (isNew && msg.eggId === 'konami') this.nexus('deepThought', from);
        return;
      }
      case 'openExternal':
        if (isAllowedExternalUrl(msg.url)) await vscode.env.openExternal(vscode.Uri.parse(msg.url));
        return;
      case 'panel.open':
        this.panel.show(msg.route ?? 'home');
        return;
    }
  }

  // ---------------------------------------------------------------- use cases

  async openChallenge(challengeId: string): Promise<void> {
    await this.ensureContent();
    const challenge = this.registry.challenge(challengeId);
    if (!challenge) throw new GameError('Unknown challenge.');
    await this.commit(this.game.openChallenge(challengeId), { reward: false });
    if (isCodeChallenge(challenge)) {
      const file = await this.workspace.ensureFile(challenge);
      await this.workspace.open(file);
      this.panel.revealBeside();
    } else {
      this.panel.show();
    }
    this.panel.post({ type: 'navigate', route: `challenge/${challengeId}` });
    this.sendChallenge(challengeId, this.panel);
  }

  /** Starts a Speed Run / Nightmare replay: the mission file goes back to its starter code, the clock starts. */
  async startTrial(mode: TrialMode, challengeId: string, options: { confirm?: boolean } = {}): Promise<void> {
    await this.ensureContent();
    const challenge = this.requireCode(challengeId);
    if (options.confirm !== false) {
      const what = mode === 'speedrun' ? 'Speed Run' : 'Nightmare trial';
      const detail =
        mode === 'speedrun'
          ? 'The clock starts now and stops when all tests pass.'
          : 'Hints, test details and the solution stay hidden until you clear it.';
      const choice = await vscode.window.showWarningMessage(
        `Start a ${what} on "${challenge.title}"? The mission file is reset to its starter code (your current code in it is replaced). ${detail}`,
        { modal: true },
        'Start',
      );
      if (choice !== 'Start') return;
    }
    const tx = this.game.startTrial(mode, challengeId);
    const file = await this.workspace.reset(challenge);
    this.lastResults.delete(challengeId);
    await this.commit(tx, { reward: false });
    await this.workspace.open(file);
    this.panel.revealBeside();
    this.panel.post({ type: 'navigate', route: `challenge/${challengeId}` });
    this.sendChallenge(challengeId, this.panel);
    this.nexus('trialStart', this.panel);
  }

  async openSandbox(language: LanguageId = this.pathLanguage): Promise<void> {
    await this.ensureContent();
    const file = await this.workspace.ensureSandbox(language);
    await this.workspace.open(file);
    this.panel.revealBeside();
    this.panel.post({ type: 'navigate', route: `sandbox/${language}` });
  }

  private async withRuntime<T>(
    language: LanguageId,
    label: string,
    target: string,
    fn: (ctx: Awaited<ReturnType<RuntimeService['ensureReady']>>, signal: AbortSignal) => Promise<T>,
  ): Promise<T | undefined> {
    let ctx;
    try {
      ctx = await this.runtime.ensureReady(language);
    } catch (err) {
      if (err instanceof RuntimeUnavailable) {
        this.broadcast({ type: 'run.output', output: { target, stdout: '', durationMs: 0, timedOut: false, truncated: false, unavailable: err.message } });
        this.pushState();
        return undefined;
      }
      throw err;
    }
    this.runAbort?.abort();
    const abort = new AbortController();
    this.runAbort = abort;
    this.broadcast({ type: 'busy', busy: true, label });
    this.broadcast({ type: 'run.started', target, label });
    try {
      return await fn(ctx, abort.signal);
    } finally {
      if (this.runAbort === abort) this.runAbort = undefined;
      this.broadcast({ type: 'busy', busy: false });
    }
  }

  async runTests(challengeId: string): Promise<void> {
    await this.ensureContent();
    const challenge = this.requireCode(challengeId);
    const file = await this.workspace.ensureFile(challenge);
    for (const f of this.workspace.filesFor(challenge)) await this.workspace.saveIfDirty(f);
    let unavailable: string | undefined;
    try {
      await this.runtime.ensureReady(challenge.language);
    } catch (err) {
      if (!(err instanceof RuntimeUnavailable)) throw err;
      unavailable = err.message;
    }
    if (unavailable) {
      const view: TestRunView = {
        challengeId,
        status: 'unavailable',
        passed: 0,
        total: challenge.mutation ? challenge.mutation.mutants.length + 1 : challenge.tests.length,
        durationMs: 0,
        tests: [],
        quality: [],
        bonuses: [],
        stages: [],
        solved: false,
        newlySolved: false,
        message: unavailable,
      };
      this.broadcast({ type: 'test.result', result: view });
      this.pushState();
      return;
    }
    const previousBest = this.game.snapshot.challenges[challengeId]?.bestPassed ?? 0;
    const wasFirstRun = this.game.snapshot.stats.successfulRuns === 0;
    const outcome = await this.withRuntime<ExecutionOutcome>(challenge.language, 'Running tests', `challenge:${challengeId}`, ({ runtime, executor }, signal) =>
      executor.runTests(
        runtime,
        { solutionPath: file, tests: challenge.tests, quality: challenge.quality, bonus: challenge.bonus, ...(challenge.mutation ? { mutation: mutationInputFor(challenge)! } : {}) },
        signal,
      ),
    );
    if (!outcome) return;
    if (outcome.cancelled) {
      this.broadcast({ type: 'toast', level: 'info', message: 'Run cancelled.' });
      return;
    }
    const evaluation = evaluate(challenge, outcome);
    const nightmare = this.game.snapshot.activeTrial?.challengeId === challengeId && this.game.snapshot.activeTrial.mode === 'nightmare';
    const shown = nightmare ? concealForNightmare(evaluation) : evaluation;
    this.workspace.showDiagnostics(file, shown);
    const tx = this.game.recordTestRun(challengeId, evaluation);
    const view: TestRunView = { ...toRunView(shown, tx.result.newlySolved), ...(tx.result.trial ? { trial: tx.result.trial } : {}) };
    this.lastResults.set(challengeId, view);
    this.broadcast({ type: 'test.result', result: view });
    await this.commit(tx);
    this.sendChallenge(challengeId, this.panel);
    let event: NexusEvent;
    if (evaluation.status === 'syntax-error') event = 'syntaxError';
    else if (tx.result.trial?.completed) event = tx.result.trial.newBest ? 'trialRecord' : 'trialClear';
    else if (tx.result.newlySolved) event = challenge.type === 'boss' ? 'bossDefeat' : 'solved';
    else if (evaluation.solved) event = 'solved';
    else if (tx.result.stagesCleared.length && challenge.type === 'boss') event = 'bossStage';
    else if (evaluation.status === 'timeout') event = 'timeout';
    else if (wasFirstRun && evaluation.status !== 'error') event = 'firstRun';
    else if (evaluation.passed > previousBest) event = 'progress';
    else event = 'fail';
    this.nexus(event);
  }

  async runActiveFile(): Promise<void> {
    const id = this.workspace.activeChallengeId();
    if (id) await this.runProgram({ kind: 'challenge', challengeId: id }, this.panel);
  }

  private async runProgram(target: RunTarget, from: WebviewTarget): Promise<void> {
    let file: string;
    let expectedOutput: string | undefined;
    let stdin: string | undefined;
    let targetKey: string;
    let language: LanguageId;
    let edited = false;
    if (target.kind === 'lesson') {
      const lesson = this.registry.lesson(target.lessonId);
      const block = lesson?.blocks.find((b) => b.id === target.blockId);
      if (!lesson || !block || block.type !== 'code' || !block.runnable) throw new GameError('Unknown code block.');
      language = languageForFence(block.language) ?? lesson.language;
      // Experiments: the learner's edited version runs exactly like sandbox code (trust gate, harness, process limits).
      edited = target.code !== undefined && target.code !== block.code;
      file = await this.workspace.writeScratch(`${lesson.localId}-${block.id}`, edited ? target.code! : block.code, language);
      if (!edited) expectedOutput = block.expectedOutput;
      targetKey = `lesson:${target.lessonId}#${target.blockId}`;
    } else if (target.kind === 'challenge') {
      const challenge = this.requireCode(target.challengeId);
      language = challenge.language;
      file = await this.workspace.ensureFile(challenge);
      for (const f of this.workspace.filesFor(challenge)) await this.workspace.saveIfDirty(f);
      stdin = target.stdin;
      targetKey = `challenge:${target.challengeId}`;
    } else {
      language = target.language ?? this.pathLanguage;
      file = await this.workspace.ensureSandbox(language);
      await this.workspace.saveIfDirty(file);
      stdin = target.stdin;
      targetKey = `sandbox:${language}`;
    }
    const outcome = await this.withRuntime(language, 'Running program', targetKey, ({ runtime, executor }, signal) => executor.runProgram(runtime, file, stdin, signal));
    if (!outcome) return;
    const output = this.toRunOutput(targetKey, outcome, expectedOutput);
    if (edited) output.edited = true;
    this.broadcast({ type: 'run.output', output });
    if (outcome.cancelled) return;
    const executed = !output.syntax && !output.unavailable && !outcome.failure;
    const tx = this.game.recordProgramRun({ executed, stdout: output.stdout });
    await this.commit(tx);
    if (tx.result.includes('deep-thought')) this.nexus('deepThought', from);
  }

  private toRunOutput(target: string, outcome: ExecutionOutcome, expectedOutput?: string): RunOutputView {
    const run = outcome.result?.run;
    const syntax = outcome.result?.syntax;
    const stdout = run?.stdout ?? '';
    const view: RunOutputView = {
      target,
      stdout,
      durationMs: run?.durationMs ?? outcome.durationMs,
      timedOut: outcome.timedOut || !!run?.timedOut,
      truncated: outcome.truncated || !!run?.outputTruncated,
    };
    if (run?.error) view.error = run.error;
    if (syntax) view.syntax = { message: `${syntax.type}: ${syntax.message}`, line: syntax.line ?? null, column: syntax.column ?? null, text: syntax.text };
    if (outcome.failure) view.unavailable = outcome.failure;
    if (expectedOutput !== undefined) {
      view.expectedOutput = expectedOutput;
      view.matchesExpected = normalizeOutput(stdout) === normalizeOutput(expectedOutput);
    }
    return view;
  }

  private async answerPredict(challengeId: string, answer: string, from: WebviewTarget): Promise<void> {
    const challenge = this.registry.challenge(challengeId);
    if (!challenge || challenge.type !== 'predict-output') throw new GameError('Not a predict-the-output mission.');
    const result = await this.commit(this.game.answerPredict(challengeId, answer));
    // Verify against real execution so the learner sees what the runtime actually prints.
    let actualOutput: string | undefined;
    try {
      const { runtime, executor } = await this.runtime.ensureReady(challenge.language);
      const file = await this.workspace.writeScratch(`predict-${challenge.localId}`, challenge.snippetCode, challenge.language);
      const outcome = await executor.runProgram(runtime, file, undefined);
      actualOutput = outcome.result?.run?.stdout;
    } catch {
      actualOutput = undefined;
    }
    from.post({
      type: 'answer.result',
      challengeId,
      correct: result.correct,
      ...(actualOutput !== undefined ? { actualOutput } : {}),
      ...(result.correct || this.game.snapshot.challenges[challengeId]?.revealed ? { expected: challenge.expected, explanation: challenge.explanation } : {}),
    });
    this.nexus(result.correct ? 'predictCorrect' : 'predictWrong', from);
    this.sendChallenge(challengeId, from);
  }

  private async exportProject(challengeId: string, from: WebviewTarget): Promise<void> {
    const challenge = this.requireCode(challengeId);
    if (!this.game.snapshot.challenges[challengeId]?.solvedAt) throw new GameError('Complete the project before exporting it.');
    const picked = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, canSelectMany: false, openLabel: 'Export project here' });
    const folder = picked?.[0];
    if (!folder) return;
    const target = path.join(folder.fsPath, `code-ascend-${challenge.localId}`);
    const existing = await fsp.readdir(target).catch(() => [] as string[]);
    if (existing.length > 0) {
      const choice = await vscode.window.showWarningMessage(
        `${target} already exists. Replace the project files in it? Other files in the folder stay untouched.`,
        { modal: true },
        'Replace',
      );
      if (choice !== 'Replace') return;
    }
    const sources = this.workspace.filesFor(challenge);
    for (const f of sources) await this.workspace.saveIfDirty(f);
    const files = await Promise.all(sources.map(async (f) => ({ name: path.basename(f), code: await fsp.readFile(f, 'utf8') })));
    const tools = challenge.language === 'typescript' ? this.runtime.typescriptTools() : undefined;
    const erase = (code: string) => {
      const erased = tools?.eraseTypeScript(code);
      return erased && 'js' in erased ? erased.js : null;
    };
    const project = buildStandaloneProject({
      challenge,
      files,
      exportedNames: mainExports(challenge.language, files[0]?.code ?? '', erase),
      ...(tools ? { typescriptVersion: tools.typescriptVersion } : {}),
    });
    await fsp.mkdir(target, { recursive: true });
    for (const f of project.files) await fsp.writeFile(path.join(target, f.path), f.content, 'utf8');
    await this.commit(this.game.markProjectExported(challengeId, target), { reward: false });
    from.post({ type: 'toast', level: 'success', message: `Project exported to ${target}` });
    const warnings = [...project.warnings];
    if (challenge.language === 'typescript') {
      // exported TypeScript runs on Node's own type stripping — say so when the Node we know is too old
      const node = this.runtime.detected('typescript') ?? this.runtime.detected('javascript');
      if (node && /built-in/i.test(node.source)) warnings.push("CODE//ASCEND runs TypeScript with VS Code's built-in Node. To run the exported project yourself (npm test), install Node.js 22.18 or newer.");
      else if (node && !nodeRunsTypeScript(node.version)) warnings.push(`Your Node.js is ${node.version}. The exported TypeScript project needs Node.js 22.18 or newer to run (npm test); inside CODE//ASCEND it keeps working.`);
    }
    for (const warning of warnings) void vscode.window.showWarningMessage(warning);
    const choice = await vscode.window.showInformationMessage(
      `Project exported to ${target} with its tests (${project.commands.test}). Initialise it as a Git repository with "git init" to start your own history.`,
      'Open Folder',
    );
    if (choice === 'Open Folder') await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(target), { forceNewWindow: true });
  }

  // ---------------------------------------------------------------- data portability

  async exportProgress(): Promise<void> {
    const stamp = new Date().toISOString().slice(0, 10);
    const uri = await vscode.window.showSaveDialog({
      defaultUri: vscode.Uri.file(path.join(os.homedir(), `code-ascend-progress-${stamp}.json`)),
      filters: { JSON: ['json'] },
      saveLabel: 'Export progress',
    });
    if (!uri) return;
    await fsp.writeFile(uri.fsPath, JSON.stringify(this.game.snapshot, null, 2), 'utf8');
    void vscode.window.showInformationMessage(`CODE//ASCEND progress exported to ${uri.fsPath}`);
  }

  async importProgress(): Promise<void> {
    const picked = await vscode.window.showOpenDialog({ canSelectMany: false, filters: { JSON: ['json'] }, openLabel: 'Import progress' });
    const file = picked?.[0];
    if (!file) return;
    let data;
    try {
      data = migrateSave(JSON.parse(await fsp.readFile(file.fsPath, 'utf8')));
    } catch (err) {
      void vscode.window.showErrorMessage(`This file is not a valid CODE//ASCEND save: ${(err as Error).message}`);
      return;
    }
    const choice = await vscode.window.showWarningMessage(
      `Replace your current progress with the imported save${data.profile ? ` of "${data.profile.callsign}"` : ''}? Export first if you want to keep the current one.`,
      { modal: true },
      'Replace',
    );
    if (choice !== 'Replace') return;
    await this.store.save(data);
    this.game.replaceData(data);
    this.lastResults.clear();
    this.pushState();
    void vscode.window.showInformationMessage('Progress imported.');
  }

  async deleteAllData(): Promise<void> {
    const choice = await vscode.window.showWarningMessage(
      'Delete ALL CODE//ASCEND data on this machine? This removes your profile, progress, achievements and all mission files. This cannot be undone. Export first if you want a backup.',
      { modal: true },
      'Delete everything',
    );
    if (choice !== 'Delete everything') return;
    await this.store.clear();
    await this.workspace.deleteAll();
    this.game.replaceData(createEmptySave());
    this.lastResults.clear();
    this.sessionStarted = false;
    this.pushState();
    this.broadcast({ type: 'navigate', route: 'boot' });
    void vscode.window.showInformationMessage('All CODE//ASCEND data was deleted.');
  }

  dispose(): void {
    this.runAbort?.abort();
    this.panel.dispose();
    for (const d of this.disposables) d.dispose();
  }
}
