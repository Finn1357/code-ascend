/**
 * GameService — applies learning events to SaveData as transactions and reports rewards.
 * All game rules live in core; the extension host only forwards events.
 */
import { evaluateAchievements, type AchievementDef } from '../achievements/definitions';
import type { Evaluation } from '../challenges/evaluator';
import { gradeReview, reviewFeedback, sameAnswer, type ReviewMark } from '../challenges/review';
import { snippetLines } from '../content/packLoader';
import type { ContentRegistry } from '../content/registry';
import { isCodeChallenge, type Challenge, type CheckBlock } from '../content/schema';
import { COMPETENCE, competenceSummary, emptyCompetence, recordEvidence } from '../learning/competence';
import { COMEBACK_DAYS, dailyChallenge, recommend } from '../learning/recommendations';
import { applyReviewOutcome } from '../learning/spacedRepetition';
import { applyWeekly } from '../learning/weekly';
import { maxHintsFor, revealAllowed } from '../challenges/tiers';
import { trialBlocker, trialElapsedMs } from '../modes/modes';
import { XP, baseXpFor, grant, levelInfo, nightmareXpFor, rankFor, soloBonusFor, totalXp } from '../progression/progression';
import { computeNodeStates } from '../skilltree/engine';
import type { ActiveTrial, ChallengeProgress, SaveData, TrialMode } from '../storage/saveData';
import { isThemeUnlocked, newlyUnlockedMilestoneThemes, themeDef } from '../themes/themes';
import { recordActiveTime } from '../stats/insights';
import { dateKey, daysBetween } from '../util/time';
import type { OnboardingInput, PreferencesPatch } from '../../shared/protocol';
import type { AchievementView, ReviewFeedbackView, RewardSummary, TrialResultView } from '../../shared/viewModels';

export class GameError extends Error {}

export interface Transaction<T> {
  result: T;
  reward: RewardSummary;
}

export function achievementView(def: AchievementDef, unlockedAt?: string): AchievementView {
  return {
    id: def.id,
    title: def.title,
    description: def.description,
    icon: def.icon,
    hidden: !!def.hidden,
    ...(unlockedAt ? { unlockedAt } : {}),
  };
}

/** Grades one Memory Sync answer: option indices for choice items, the typed output for predict items. */
export function gradeReviewAnswer(q: { kind: 'choice' | 'predict'; answer: number[]; expected?: string }, answer: number[], text?: string): boolean {
  if (q.kind === 'predict') return normalizeOutput(text ?? '') === normalizeOutput(q.expected ?? '') && (q.expected ?? '').trim().length > 0;
  return sameAnswer(answer, q.answer);
}

export function normalizeOutput(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .replace(/\n+$/, '');
}

export class GameService {
  private data: SaveData;

  constructor(
    data: SaveData,
    private registry: ContentRegistry,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.data = data;
  }

  get snapshot(): SaveData {
    return this.data;
  }

  /** Weekly Ops and similar meta systems only run once a profile exists. */
  get profileReady(): boolean {
    return !!this.data.profile;
  }

  setRegistry(registry: ContentRegistry): void {
    this.registry = registry;
  }

  replaceData(data: SaveData): void {
    this.data = data;
  }

  // ---------------------------------------------------------------- transaction core

  private transact<T>(fn: (draft: SaveData, now: Date) => T): Transaction<T> {
    const now = this.now();
    const before = this.data;
    const draft = structuredClone(before);
    const result = fn(draft, now);
    this.touch(draft, now, false);
    const summaryBefore = competenceSummary(before, this.registry);
    const summaryAfter = competenceSummary(draft, this.registry);
    const unlocked = evaluateAchievements({ data: draft, registry: this.registry, summary: summaryAfter }, now);
    const xpBefore = totalXp(before);
    const xpAfter = totalXp(draft);
    const lvBefore = levelInfo(xpBefore).level;
    const lvAfter = levelInfo(xpAfter).level;
    const newEntries = draft.ledger.slice(before.ledger.length);
    const competence = Object.entries(draft.competence)
      .map(([skillId, c]) => ({ skillId, before: before.competence[skillId]?.level ?? 0, after: c.level }))
      .filter((c) => c.after > c.before)
      .map((c) => ({ ...c, title: this.registry.skillNode(c.skillId)?.title ?? c.skillId }));
    this.data = draft;
    return {
      result,
      reward: {
        xp: newEntries.map((e) => ({ key: e.key, amount: e.amount, reason: e.reason })),
        xpGained: xpAfter - xpBefore,
        levelBefore: lvBefore,
        levelAfter: lvAfter,
        rankBefore: rankFor(lvBefore, summaryBefore).current.title,
        rankAfter: rankFor(lvAfter, summaryAfter).current.title,
        skillPointsGained: Math.max(0, lvAfter - lvBefore),
        achievements: unlocked.map((a) => achievementView(a, draft.achievements[a.id])),
        themes: newlyUnlockedMilestoneThemes(before, draft, summaryBefore, summaryAfter),
        competence,
      },
    };
  }

  /** Records activity; detects a comeback when `detectComeback` is set. */
  private touch(draft: SaveData, now: Date, detectComeback: boolean): boolean {
    let comeback = false;
    const last = draft.activity.lastActiveAt;
    if (detectComeback && last && daysBetween(last, now) >= COMEBACK_DAYS) {
      draft.activity.previousActiveAt = last;
      draft.activity.comebackAt = now.toISOString();
      comeback = true;
    }
    draft.activity.firstSeenAt ??= now.toISOString();
    draft.activity.lastActiveAt = now.toISOString();
    recordActiveTime(draft, now);
    const today = dateKey(now);
    if (!draft.activity.days.includes(today)) {
      draft.activity.days.push(today);
      if (draft.activity.days.length > 400) draft.activity.days.splice(0, draft.activity.days.length - 400);
    }
    return comeback;
  }

  /** Called once per VS Code session when the learner opens CODE//ASCEND. */
  startSession(): Transaction<{ comeback: boolean; daysAway: number }> {
    return this.transact((draft, now) => {
      const last = draft.activity.lastActiveAt;
      const daysAway = last ? daysBetween(last, now) : 0;
      const comeback = this.touch(draft, now, true);
      return { comeback, daysAway };
    });
  }

  /** Persists today's daily pick (stable for the day). Returns true when it changed. */
  ensureDaily(): boolean {
    const now = this.now();
    const today = dateKey(now);
    if (this.data.daily?.date === today && this.registry.challenge(this.data.daily.challengeId)) return false;
    const nodes = computeNodeStates(this.registry, this.data);
    // The daily pick should be an alternative, not the mission the path recommends anyway.
    const primary = recommend(this.registry, this.data, now, nodes).primary?.itemId;
    const pick = dailyChallenge(this.registry, this.data, now, nodes, primary);
    if (!pick) {
      if (!this.data.daily) return false;
      delete this.data.daily;
      return true;
    }
    this.data.daily = { date: today, challengeId: pick.id };
    return true;
  }

  // ---------------------------------------------------------------- profile & preferences

  completeOnboarding(input: OnboardingInput): Transaction<void> {
    return this.transact((draft, now) => {
      draft.profile = {
        callsign: input.callsign,
        createdAt: now.toISOString(),
        experience: input.experience,
        primaryLanguage: input.primaryLanguage,
        goals: input.goals,
        intensity: input.intensity,
        interests: input.interests,
      };
      draft.preferences.uiLanguage = input.uiLanguage;
      draft.preferences.storyMode = input.storyMode;
      draft.preferences.nexusPersonality = input.nexusPersonality;
      draft.preferences.introSeen = true;
      const validModules = new Set(this.registry.allModules().map((m) => `${m.packId}:${m.id}`));
      draft.path.skippedModules = input.skipModules.filter((m) => validModules.has(m));
      const pack = this.registry.packs.find((p) => p.manifest.language === input.primaryLanguage);
      if (pack) draft.path.packId = pack.manifest.id;
    });
  }

  /** Switches the learning path to another installed pack. Progress in every pack is kept. */
  selectPath(packId: string): Transaction<void> {
    if (!this.registry.packs.some((p) => p.manifest.id === packId)) throw new GameError('Unknown course.');
    return this.transact((draft) => {
      draft.path.packId = packId;
    });
  }

  /** Chooses (or clears with `null`) the focus specialisation of a course. Changes recommendations only. */
  chooseSpecialization(packId: string, specId: string | null): Transaction<void> {
    const pack = this.registry.packs.find((p) => p.manifest.id === packId);
    if (!pack) throw new GameError('Unknown course.');
    if (specId !== null && !pack.skillTree.specializations.some((s) => s.id === specId)) throw new GameError('Unknown specialisation.');
    return this.transact((draft) => {
      if (specId === null) delete draft.specializations[packId];
      else draft.specializations[packId] = specId;
    });
  }

  updatePreferences(patch: PreferencesPatch): Transaction<void> {
    return this.transact((draft) => {
      if (patch.theme !== undefined) {
        const theme = themeDef(patch.theme);
        if (!theme || !isThemeUnlocked(theme, draft, competenceSummary(draft, this.registry))) {
          throw new GameError('That theme is still locked.');
        }
      }
      Object.assign(draft.preferences, patch);
    });
  }

  updateProfile(patch: Partial<NonNullable<SaveData['profile']>>): Transaction<void> {
    return this.transact((draft) => {
      if (!draft.profile) throw new GameError('No profile yet.');
      Object.assign(draft.profile, patch);
    });
  }

  markIntroSeen(): Transaction<void> {
    return this.transact((draft) => {
      draft.preferences.introSeen = true;
    });
  }

  unlockTheme(themeId: string): Transaction<void> {
    return this.transact((draft) => {
      const theme = themeDef(themeId);
      if (!theme || theme.unlock.type !== 'skillPoints') throw new GameError('This theme cannot be bought with Skill Points.');
      if (draft.unlocks.themes.includes(themeId)) return;
      const level = levelInfo(totalXp(draft)).level;
      const available = Math.max(0, level - 1 - draft.unlocks.spentSkillPoints);
      if (available < theme.unlock.cost) throw new GameError(`You need ${theme.unlock.cost} Skill Points (you have ${available}).`);
      draft.unlocks.themes.push(themeId);
      draft.unlocks.spentSkillPoints += theme.unlock.cost;
    });
  }

  setModuleSkipped(packId: string, moduleId: string, skip: boolean): Transaction<void> {
    return this.transact((draft) => {
      if (!this.registry.module(packId, moduleId)) throw new GameError('Unknown module.');
      const key = `${packId}:${moduleId}`;
      draft.path.skippedModules = draft.path.skippedModules.filter((m) => m !== key);
      if (skip) draft.path.skippedModules.push(key);
    });
  }

  recordEasterEgg(eggId: string): Transaction<boolean> {
    return this.transact((draft) => {
      if (draft.easterEggs.includes(eggId)) return false;
      draft.easterEggs.push(eggId);
      return true;
    });
  }

  // ---------------------------------------------------------------- lessons

  openLesson(lessonId: string): Transaction<void> {
    const lesson = this.registry.lesson(lessonId);
    if (!lesson) throw new GameError('Unknown lesson.');
    return this.transact((draft, now) => {
      draft.lessons[lessonId] ??= { openedAt: now.toISOString(), checks: {} };
      for (const skill of lesson.skills) recordEvidence(draft, skill, COMPETENCE.seen, `lesson:${lesson.id}`, now);
    });
  }

  answerCheck(lessonId: string, checkId: string, answer: number[]): Transaction<{ correct: boolean; explanation: string; correctAnswer?: number[] }> {
    const lesson = this.registry.lesson(lessonId);
    const block = lesson?.blocks.find((b): b is CheckBlock => b.type === 'check' && b.id === checkId);
    if (!lesson || !block) throw new GameError('Unknown check.');
    return this.transact((draft, now) => {
      const progress = (draft.lessons[lessonId] ??= { openedAt: now.toISOString(), checks: {} });
      const state = (progress.checks[checkId] ??= { correct: false, attempts: 0 });
      const correct = sameAnswer(answer, block.answer);
      state.attempts += 1;
      state.correct = state.correct || correct;
      return {
        correct,
        explanation: block.explanation,
        ...(correct || state.attempts >= 2 ? { correctAnswer: block.answer } : {}),
      };
    });
  }

  completeLesson(lessonId: string): Transaction<void> {
    const lesson = this.registry.lesson(lessonId);
    if (!lesson) throw new GameError('Unknown lesson.');
    return this.transact((draft, now) => {
      const progress = (draft.lessons[lessonId] ??= { openedAt: now.toISOString(), checks: {} });
      const checks = lesson.blocks.filter((b) => b.type === 'check');
      const open = checks.filter((c) => !progress.checks[c.id]?.correct);
      if (open.length > 0) throw new GameError('Answer every knowledge check correctly to complete the lesson.');
      progress.completedAt ??= now.toISOString();
      grant(draft, `lesson:${lesson.id}`, XP.lesson, `Lesson: ${lesson.title}`, now.toISOString());
      const [primary, ...rest] = lesson.skills;
      if (primary) recordEvidence(draft, primary, checks.length > 0 ? COMPETENCE.understood : COMPETENCE.seen, `lesson:${lesson.id}`, now);
      for (const skill of rest) recordEvidence(draft, skill, COMPETENCE.seen, `lesson:${lesson.id}`, now);
    });
  }

  // ---------------------------------------------------------------- challenges

  private progress(draft: SaveData, challengeId: string): ChallengeProgress {
    return (draft.challenges[challengeId] ??= {
      runs: 0,
      failedRunsBeforeSolve: 0,
      hintsUsed: 0,
      revealed: false,
      bestPassed: 0,
      totalTests: 0,
      stagesCleared: [],
      bonuses: [],
      answerAttempts: 0,
    });
  }

  private requireChallenge(challengeId: string): Challenge {
    const challenge = this.registry.challenge(challengeId);
    if (!challenge) throw new GameError('Unknown challenge.');
    return challenge;
  }

  openChallenge(challengeId: string): Transaction<void> {
    this.requireChallenge(challengeId);
    return this.transact((draft, now) => {
      this.progress(draft, challengeId).openedAt ??= now.toISOString();
    });
  }

  private assertNoTrial(challengeId: string, what: string): void {
    if (this.data.activeTrial?.challengeId === challengeId) throw new GameError(`${what} are switched off during a trial. Abandon the trial to use them.`);
  }

  useHint(challengeId: string): Transaction<{ revealed: string[] }> {
    const challenge = this.requireChallenge(challengeId);
    this.assertNoTrial(challengeId, 'Hints');
    return this.transact((draft) => {
      const p = this.progress(draft, challengeId);
      if (p.hintsUsed < maxHintsFor(challenge)) {
        p.hintsUsed += 1;
        draft.stats.hintsUsed += 1;
      }
      return { revealed: challenge.hints.slice(0, Math.min(p.hintsUsed, maxHintsFor(challenge))) };
    });
  }

  revealSolution(challengeId: string): Transaction<void> {
    const challenge = this.requireChallenge(challengeId);
    this.assertNoTrial(challengeId, 'Solutions');
    if (!revealAllowed(challenge)) throw new GameError('This project tier has no solution reveal — building it yourself is the point. Use the milestone briefings and the failing tests.');
    return this.transact((draft) => {
      const p = this.progress(draft, challengeId);
      const tried = isCodeChallenge(challenge) ? p.runs > 0 : p.answerAttempts > 0;
      if (!tried) throw new GameError('Give it at least one real attempt before revealing the solution.');
      p.revealed = true;
    });
  }

  /** Reset to starter code: keeps the solve record, re-enables a solo practice run (no XP). */
  resetChallenge(challengeId: string): Transaction<void> {
    this.requireChallenge(challengeId);
    return this.transact((draft) => {
      const p = this.progress(draft, challengeId);
      p.hintsUsed = 0;
      if (p.solvedAt) p.revealed = false;
    });
  }

  private onSolved(draft: SaveData, challenge: Challenge, p: ChallengeProgress, now: Date, competenceLevel: number): void {
    const at = now.toISOString();
    p.solvedAt = at;
    const solo = p.hintsUsed === 0 && !p.revealed;
    p.solo = solo;
    grant(draft, `solve:${challenge.id}`, baseXpFor(challenge), `Solved: ${challenge.title}`, at);
    if (solo) {
      grant(draft, `solo:${challenge.id}`, soloBonusFor(challenge), 'Solo bonus — no hints, no reveal', at);
      draft.stats.soloSolves += 1;
      draft.bests.currentSoloChain += 1;
      draft.bests.longestSoloChain = Math.max(draft.bests.longestSoloChain, draft.bests.currentSoloChain);
      draft.bests.hardestSolo = Math.max(draft.bests.hardestSolo, challenge.difficulty);
    } else {
      draft.bests.currentSoloChain = 0;
    }
    if (p.failedRunsBeforeSolve >= XP.gritThreshold) {
      grant(draft, `grit:${challenge.id}`, XP.grit, 'Grit — you kept going and cracked it', at);
    }
    for (const skill of challenge.skills) recordEvidence(draft, skill, solo ? competenceLevel : Math.min(competenceLevel, COMPETENCE.assisted), `challenge:${challenge.id}`, now);
    if (draft.daily?.challengeId === challenge.id && draft.daily.date === dateKey(now)) {
      grant(draft, `daily:${dateKey(now)}`, XP.daily, 'Daily challenge', at);
    }
    // Placement: all placement items of a module solved → module tested out.
    for (const mod of this.registry.allModules()) {
      const key = `${mod.packId}:${mod.id}`;
      if (mod.placement.length && !draft.path.testedOutModules.includes(key) && mod.placement.every((id) => draft.challenges[id]?.solvedAt)) {
        draft.path.testedOutModules.push(key);
      }
    }
  }

  // ---------------------------------------------------------------- weekly ops

  /**
   * Grants Weekly Ops XP for objectives that earlier actions completed. Runs as its own transaction
   * (called by the host after every saved action) so each reward stays attributable to one cause.
   */
  settleWeekly(): Transaction<void> {
    return this.transact((draft, now) => applyWeekly(draft, this.registry, now));
  }

  // ---------------------------------------------------------------- trials (Speed Run / Nightmare)

  /** Starts a replay trial of a solved mission. Replaces any running trial; hints and reveal are switched off. */
  startTrial(mode: TrialMode, challengeId: string): Transaction<void> {
    const challenge = this.requireChallenge(challengeId);
    const blocker = trialBlocker(challenge, this.data, mode);
    if (blocker) throw new GameError(blocker);
    return this.transact((draft, now) => {
      const p = this.progress(draft, challengeId);
      p.hintsUsed = 0;
      p.revealed = false;
      draft.activeTrial = { mode, challengeId, startedAt: now.toISOString(), runs: 0 };
    });
  }

  /** Ends the running trial without a result. Returns the challenge it belonged to. */
  abandonTrial(): Transaction<string | null> {
    return this.transact((draft) => {
      const id = draft.activeTrial?.challengeId ?? null;
      delete draft.activeTrial;
      return id;
    });
  }

  private completeTrial(draft: SaveData, challenge: Challenge, active: ActiveTrial, now: Date): TrialResultView {
    const at = now.toISOString();
    const record = (draft.trials[challenge.id] ??= {});
    delete draft.activeTrial;
    if (active.mode === 'speedrun') {
      const elapsedMs = trialElapsedMs(active.startedAt, now);
      const prev = record.speedrun;
      const improved = !!prev && elapsedMs < prev.bestMs;
      record.speedrun = prev
        ? {
            ...prev,
            lastMs: elapsedMs,
            lastAt: at,
            runs: prev.runs + 1,
            ...(improved ? { bestMs: elapsedMs, bestAt: at, improvements: prev.improvements + 1 } : {}),
          }
        : { bestMs: elapsedMs, firstMs: elapsedMs, lastMs: elapsedMs, runs: 1, improvements: 0, bestAt: at, lastAt: at };
      grant(draft, `speedrun:${challenge.id}`, XP.speedrun, `Speed Run: ${challenge.title}`, at);
      return {
        mode: 'speedrun',
        completed: true,
        runs: active.runs,
        elapsedMs,
        bestMs: record.speedrun.bestMs,
        ...(prev ? { previousBestMs: prev.bestMs } : {}),
        newBest: improved,
        first: !prev,
      };
    }
    const prev = record.nightmare;
    record.nightmare = prev
      ? { ...prev, clears: prev.clears + 1, bestRuns: Math.min(prev.bestRuns, active.runs), lastAt: at }
      : { clearedAt: at, clears: 1, bestRuns: active.runs, lastAt: at };
    grant(draft, `nightmare:${challenge.id}`, nightmareXpFor(challenge), `Nightmare cleared: ${challenge.title}`, at);
    return { mode: 'nightmare', completed: true, runs: active.runs, newBest: !!prev && active.runs < prev.bestRuns, first: !prev };
  }

  recordTestRun(
    challengeId: string,
    evaluation: Evaluation,
  ): Transaction<{ newlySolved: boolean; stagesCleared: string[]; bonuses: string[]; trial?: TrialResultView }> {
    const challenge = this.requireChallenge(challengeId);
    if (!isCodeChallenge(challenge)) throw new GameError('Not a code challenge.');
    return this.transact((draft, now) => {
      const at = now.toISOString();
      const p = this.progress(draft, challengeId);
      p.runs += 1;
      p.firstRunAt ??= at;
      p.lastRunAt = at;
      draft.stats.runs += 1;
      draft.stats.testRuns += 1;
      if (evaluation.status !== 'syntax-error' && evaluation.status !== 'error') draft.stats.successfulRuns += 1;
      const passedKeys = new Set(draft.stats.testsPassed);
      for (const t of evaluation.tests) if (t.status === 'passed') passedKeys.add(`${challengeId}#${t.id}`);
      draft.stats.testsPassed = [...passedKeys];
      p.bestPassed = Math.max(p.bestPassed, evaluation.passed);
      p.totalTests = evaluation.total;
      if (evaluation.hp) p.lastHp = evaluation.hp.remaining;

      const stagesCleared: string[] = [];
      for (const stage of evaluation.stages) {
        if (!stage.cleared || p.stagesCleared.includes(stage.id)) continue;
        p.stagesCleared.push(stage.id);
        stagesCleared.push(stage.id);
        const def = challenge.stages.find((s) => s.id === stage.id);
        if (challenge.type === 'boss') grant(draft, `stage:${challengeId}:${stage.id}`, XP.bossStage, `Boss stage: ${stage.title}`, at);
        if (challenge.type === 'project') grant(draft, `stage:${challengeId}:${stage.id}`, XP.projectMilestone, `Milestone: ${stage.title}`, at);
        if (def?.bugs) draft.stats.bugsFixed += def.bugs;
      }

      const wasSolved = !!p.solvedAt;
      let newlySolved = false;
      if (evaluation.solved && !wasSolved) {
        newlySolved = true;
        const level =
          challenge.transfer || challenge.type === 'boss' || challenge.type === 'project' || challenge.type === 'broken-system' ? COMPETENCE.transfer : COMPETENCE.independent;
        this.onSolved(draft, challenge, p, now, level);
        if (challenge.type === 'fix-bug' || challenge.type === 'broken-system') draft.stats.bugsFixed += challenge.bugCount || 1;
        if (challenge.type === 'refactor') draft.stats.refactorsClean += 1;
        if (challenge.type === 'boss') {
          const started = new Date(p.firstRunAt ?? at).getTime();
          p.defeatMs = Math.max(0, now.getTime() - started);
          draft.bests.fastestBossMs = Math.min(draft.bests.fastestBossMs ?? Number.MAX_SAFE_INTEGER, p.defeatMs);
        }
        if (challenge.type === 'project' && !draft.portfolio.some((e) => e.challengeId === challengeId)) {
          draft.portfolio.push({ challengeId, title: challenge.title, completedAt: at, skills: challenge.skills });
        }
      } else if (evaluation.solved && wasSolved && p.hintsUsed === 0 && !p.revealed) {
        // Practice re-solve after reset: competence evidence, no XP.
        const level = challenge.transfer || challenge.type === 'boss' || challenge.type === 'project' ? COMPETENCE.transfer : COMPETENCE.independent;
        for (const skill of challenge.skills) recordEvidence(draft, skill, level, `practice:${challengeId}`, now);
      } else if (!evaluation.solved && !wasSolved) {
        p.failedRunsBeforeSolve += 1;
      }

      const bonuses: string[] = [];
      for (const bonus of evaluation.bonuses) {
        if (!bonus.passed || p.bonuses.includes(bonus.id)) continue;
        p.bonuses.push(bonus.id);
        bonuses.push(bonus.id);
        draft.stats.bonusesCompleted += 1;
        grant(draft, `bonus:${challengeId}:${bonus.id}`, bonus.xp, `Bonus: ${bonus.title}`, at);
      }

      let trial: TrialResultView | undefined;
      const active = draft.activeTrial;
      if (active && active.challengeId === challengeId) {
        active.runs += 1;
        trial = evaluation.solved
          ? this.completeTrial(draft, challenge, active, now)
          : { mode: active.mode, completed: false, runs: active.runs, newBest: false, first: false };
      }
      return { newlySolved, stagesCleared, bonuses, ...(trial ? { trial } : {}) };
    });
  }

  recordProgramRun(outcome: { executed: boolean; stdout: string }): Transaction<string[]> {
    return this.transact((draft) => {
      draft.stats.runs += 1;
      const eggs: string[] = [];
      if (outcome.executed) {
        draft.stats.successfulRuns += 1;
        const lines = outcome.stdout.split(/\r?\n/).map((l) => l.trim());
        if (lines.includes('42') && !draft.easterEggs.includes('deep-thought')) eggs.push('deep-thought');
        if (outcome.stdout.includes('The Zen of Python') && !draft.easterEggs.includes('import-this')) eggs.push('import-this');
      }
      draft.easterEggs.push(...eggs);
      return eggs;
    });
  }

  answerPredict(challengeId: string, answer: string): Transaction<{ correct: boolean; newlySolved: boolean }> {
    const challenge = this.requireChallenge(challengeId);
    if (challenge.type !== 'predict-output') throw new GameError('Not a predict-the-output challenge.');
    return this.transact((draft, now) => {
      const p = this.progress(draft, challengeId);
      p.answerAttempts += 1;
      const accepted = [challenge.expected, ...challenge.accept].map(normalizeOutput);
      const correct = accepted.includes(normalizeOutput(answer));
      let newlySolved = false;
      if (correct && !p.solvedAt) {
        newlySolved = true;
        p.correctFirstTry = p.answerAttempts === 1;
        if (p.correctFirstTry && !p.revealed) draft.stats.predictFirstTry += 1;
        this.onSolved(draft, challenge, p, now, COMPETENCE.understood);
      } else if (!correct && !p.solvedAt) {
        p.failedRunsBeforeSolve += 1;
      }
      return { correct, newlySolved };
    });
  }

  answerQuiz(
    challengeId: string,
    answers: Record<string, number[]>,
  ): Transaction<{ correct: boolean; newlySolved: boolean; perQuestion: Record<string, { correct: boolean; explanation: string; answer: number[] }> }> {
    const challenge = this.requireChallenge(challengeId);
    if (challenge.type !== 'quiz') throw new GameError('Not a quiz.');
    return this.transact((draft, now) => {
      const p = this.progress(draft, challengeId);
      p.answerAttempts += 1;
      const perQuestion: Record<string, { correct: boolean; explanation: string; answer: number[] }> = {};
      for (const q of challenge.questions) {
        const ok = sameAnswer(answers[q.id] ?? [], q.answer);
        perQuestion[q.id] = { correct: ok, explanation: q.explanation, answer: q.answer };
      }
      const correct = Object.values(perQuestion).every((r) => r.correct);
      let newlySolved = false;
      if (correct && !p.solvedAt) {
        newlySolved = true;
        p.correctFirstTry = p.answerAttempts === 1;
        this.onSolved(draft, challenge, p, now, COMPETENCE.understood);
      } else if (!correct && !p.solvedAt) {
        p.failedRunsBeforeSolve += 1;
      }
      return { correct, newlySolved, perQuestion };
    });
  }

  /** Code review / debugging detective: flagged lines (+ root-cause answer) are graded against the findings. */
  answerReview(challengeId: string, marks: ReviewMark[], answer?: number[]): Transaction<{ correct: boolean; newlySolved: boolean; feedback: ReviewFeedbackView }> {
    const challenge = this.requireChallenge(challengeId);
    if (challenge.type !== 'code-review' && challenge.type !== 'debug-detective') throw new GameError('Not a review mission.');
    return this.transact((draft, now) => {
      const p = this.progress(draft, challengeId);
      p.answerAttempts += 1;
      const grade = gradeReview(challenge, marks, answer, snippetLines(challenge.snippetCode).length);
      let newlySolved = false;
      if (grade.correct && !p.solvedAt) {
        newlySolved = true;
        p.correctFirstTry = p.answerAttempts === 1;
        const found = challenge.findings.filter((f) => f.category === 'bug').length;
        draft.stats.bugsFound += found;
        this.onSolved(draft, challenge, p, now, COMPETENCE.independent);
      } else if (!grade.correct && !p.solvedAt) {
        p.failedRunsBeforeSolve += 1;
      }
      return { correct: grade.correct, newlySolved, feedback: reviewFeedback(challenge, grade) };
    });
  }

  // ---------------------------------------------------------------- reviews

  finishReview(results: { skillId: string; correct: boolean }[]): Transaction<{ skills: number }> {
    return this.transact((draft, now) => {
      if (results.length === 0) return { skills: 0 };
      const perSkill = new Map<string, boolean>();
      for (const r of results) perSkill.set(r.skillId, (perSkill.get(r.skillId) ?? true) && r.correct);
      for (const [skillId, allCorrect] of perSkill) {
        const c = (draft.competence[skillId] ??= emptyCompetence());
        applyReviewOutcome(c, allCorrect, now);
      }
      draft.stats.reviewsDone += 1;
      grant(draft, `review:${dateKey(now)}`, XP.review, 'Memory Sync', now.toISOString());
      return { skills: perSkill.size };
    });
  }

  // ---------------------------------------------------------------- portfolio

  markProjectExported(challengeId: string, folder: string): Transaction<void> {
    return this.transact((draft) => {
      const entry = draft.portfolio.find((e) => e.challengeId === challengeId);
      if (entry) entry.exportedTo = folder;
    });
  }
}
