/**
 * Builds view models for the webview. Pure. This is the single place where content is sanitised:
 * check answers, hidden tests and unrevealed solutions never leave the host.
 */
import { achievementView } from '../game/gameService';
import { availableAchievements } from '../achievements/definitions';
import { describeRule, describeTest, minTestsRule, mutationChecks } from '../challenges/evaluator';
import { maxHintsFor, revealAllowed, tierOf } from '../challenges/tiers';
import { LANGUAGE_INFO, LANGUAGES, missionFileName, type LanguageId } from '../content/languages';
import type { ContentRegistry, ReviewQuestion } from '../content/registry';
import { REVIEW_CATEGORIES, isCodeChallenge, isReviewChallenge, type Challenge, type ContentItem, type Lesson, type ResolvedModule, type ReviewChallenge } from '../content/schema';
import { COMPETENCE, competenceSummary } from '../learning/competence';
import { isComebackActive, nextPathItem, recommend } from '../learning/recommendations';
import { dueSkills, nextDueAt } from '../learning/spacedRepetition';
import { quickSessions, recentCapabilities } from '../learning/sessions';
import { weeklyStatus } from '../learning/weekly';
import { buildInsights } from '../stats/insights';
import { MODE_IDS, MODE_KIND, collectionChallenges, isTrialCandidate, trialBlocker } from '../modes/modes';
import { baseXpFor, hasGrant, levelInfo, nightmareXpFor, rankFor, skillPoints, totalXp, XP } from '../progression/progression';
import { computeNodeStates, isItemDone, isItemSkipped, itemStatus, moduleKey, type NodeStatus } from '../skilltree/engine';
import { specializationProgress } from '../skilltree/specializations';
import type { SaveData } from '../storage/saveData';
import { THEMES, isThemeUnlocked } from '../themes/themes';
import { addDays, dateKey, daysBetween } from '../util/time';
import type {
  ActiveTrialView,
  AppState,
  ChallengeReviewView,
  ChallengeTrialsView,
  ChallengeView,
  ItemSummary,
  LessonBlockView,
  LessonView,
  ModeEntryView,
  ModeView,
  OperationView,
  QuickSessionView,
  ReviewQuestionView,
  RuntimeView,
  StatsView,
  TestRunView,
} from '../../shared/viewModels';

const DAILY_MINUTES = { micro: 5, focused: 15, deep: 45 } as const;

export function itemSummary(item: ContentItem, data: SaveData, nodes: Map<string, NodeStatus>): ItemSummary {
  return {
    id: item.id,
    kind: item.kind,
    type: item.kind === 'lesson' ? 'lesson' : item.type,
    title: item.title,
    minutes: item.minutes,
    ...(item.kind === 'challenge' ? { difficulty: item.difficulty, xp: baseXpFor(item) } : { xp: XP.lesson }),
    skills: item.skills,
    status: itemStatus(item, data, nodes),
    ...(item.kind === 'challenge' && data.challenges[item.id]?.solo ? { solo: true } : {}),
    moduleId: item.moduleId,
  };
}

function streak(days: string[], now: Date): number {
  const set = new Set(days);
  let count = 0;
  let cursor = now;
  if (!set.has(dateKey(cursor))) cursor = addDays(cursor, -1);
  while (set.has(dateKey(cursor))) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}

function buildStats(registry: ContentRegistry, data: SaveData, now: Date): StatsView {
  const summary = competenceSummary(data, registry);
  const challenges = registry.allChallenges();
  const solved = challenges.filter((c) => data.challenges[c.id]?.solvedAt).length;
  const weekAgo = dateKey(addDays(now, -6));
  return {
    challengesSolved: solved,
    challengesTotal: challenges.length,
    lessonsCompleted: registry.allLessons().filter((l) => data.lessons[l.id]?.completedAt).length,
    lessonsTotal: registry.allLessons().length,
    testsPassed: data.stats.testsPassed.length,
    bugsFixed: data.stats.bugsFixed,
    soloSolves: data.stats.soloSolves,
    soloRate: solved ? Math.round((data.stats.soloSolves / solved) * 100) : 0,
    runs: data.stats.runs,
    reviewsDone: data.stats.reviewsDone,
    hintsUsed: data.stats.hintsUsed,
    bossesDefeated: summary.bossesDefeated,
    projectsCompleted: summary.projectsCompleted,
    skillsIndependent: summary.independentSkills,
    skillsMastered: summary.masteredSkills,
    activeDaysThisWeek: data.activity.days.filter((d) => d >= weekAgo).length,
    streak: streak(data.activity.days, now),
    longestSoloChain: data.bests.longestSoloChain,
    hardestSolo: data.bests.hardestSolo,
    ...(data.bests.fastestBossMs !== undefined ? { fastestBossMs: data.bests.fastestBossMs } : {}),
  };
}

function modeEntry(challenge: Challenge, data: SaveData, nodes: Map<string, NodeStatus>): ModeEntryView {
  const trial = data.trials[challenge.id];
  return {
    challengeId: challenge.id,
    title: challenge.title,
    type: challenge.type,
    language: challenge.language,
    difficulty: challenge.difficulty,
    minutes: challenge.minutes,
    status: itemStatus(challenge, data, nodes),
    solved: !!data.challenges[challenge.id]?.solvedAt,
    ...(trial?.speedrun ? { bestMs: trial.speedrun.bestMs, speedRuns: trial.speedrun.runs } : {}),
    ...(trial?.nightmare ? { cleared: true, bestRuns: trial.nightmare.bestRuns } : {}),
  };
}

export function buildModes(registry: ContentRegistry, data: SaveData, nodes: Map<string, NodeStatus>): ModeView[] {
  return MODE_IDS.map((id): ModeView => {
    const kind = MODE_KIND[id];
    if (id === 'speedrun' || id === 'nightmare') {
      const candidates = registry.allChallenges().filter((c) => isTrialCandidate(c, id));
      const playable = candidates.filter((c) => trialBlocker(c, data, id) === null);
      return {
        id,
        kind,
        entries: playable.map((c) => ({ ...modeEntry(c, data, nodes), playable: true })),
        lockedCount: candidates.length - playable.length,
        ...(id === 'speedrun' ? { xp: XP.speedrun } : {}),
      };
    }
    return { id, kind, entries: collectionChallenges(registry, id).map((c) => modeEntry(c, data, nodes)), lockedCount: 0 };
  });
}

export function buildActiveTrial(registry: ContentRegistry, data: SaveData): ActiveTrialView | null {
  const active = data.activeTrial;
  const challenge = active ? registry.challenge(active.challengeId) : undefined;
  if (!active || !challenge) return null;
  const best = data.trials[challenge.id]?.speedrun?.bestMs;
  return {
    mode: active.mode,
    challengeId: challenge.id,
    title: challenge.title,
    startedAt: active.startedAt,
    runs: active.runs,
    ...(active.mode === 'speedrun' && best !== undefined ? { bestMs: best } : {}),
  };
}

function challengeReview(challenge: ReviewChallenge, showSolution: boolean): ChallengeReviewView {
  const q = challenge.question;
  const e = challenge.evidence;
  return {
    snippet: challenge.snippetCode,
    fileName: challenge.snippetFile,
    findingCount: challenge.findings.length,
    categories: challenge.type === 'debug-detective' ? [] : [...REVIEW_CATEGORIES],
    maxFalsePositives: challenge.maxFalsePositives,
    ...(e
      ? {
          evidence: {
            command: `${LANGUAGE_INFO[challenge.language].runCommand} ${challenge.snippetFile}`,
            ...(e.stdin !== undefined ? { stdin: e.stdin } : {}),
            stdout: e.stdout,
            ...(e.error ? { error: e.error } : {}),
          },
        }
      : {}),
    ...(q ? { question: { id: q.id, prompt: q.prompt, ...(q.code ? { code: q.code } : {}), options: q.options, multi: q.answer.length > 1 } } : {}),
    ...(showSolution
      ? {
          findings: challenge.findings.map((f) => ({ id: f.id, title: f.title, lines: f.lines, category: f.category, explanation: f.explanation })),
          ...(q ? { answer: q.answer } : {}),
        }
      : {}),
  };
}

function challengeTrials(challenge: Challenge, data: SaveData): ChallengeTrialsView | undefined {
  if (!isTrialCandidate(challenge, 'speedrun')) return undefined;
  const record = data.trials[challenge.id];
  const speedBlocker = trialBlocker(challenge, data, 'speedrun');
  const nightmareBlocker = trialBlocker(challenge, data, 'nightmare');
  const active = data.activeTrial?.challengeId === challenge.id ? data.activeTrial : undefined;
  return {
    ...(active ? { active: { mode: active.mode, startedAt: active.startedAt, runs: active.runs } } : {}),
    speedrun: {
      playable: speedBlocker === null,
      ...(speedBlocker ? { blocker: speedBlocker } : {}),
      ...(record?.speedrun ? { bestMs: record.speedrun.bestMs, lastMs: record.speedrun.lastMs } : {}),
      runs: record?.speedrun?.runs ?? 0,
      xp: XP.speedrun,
      xpEarned: hasGrant(data, `speedrun:${challenge.id}`),
    },
    nightmare: {
      playable: nightmareBlocker === null,
      ...(nightmareBlocker ? { blocker: nightmareBlocker } : {}),
      cleared: !!record?.nightmare,
      ...(record?.nightmare ? { bestRuns: record.nightmare.bestRuns } : {}),
      xp: nightmareXpFor(challenge),
    },
  };
}

export interface AppStateInput {
  registry: ContentRegistry;
  data: SaveData;
  now: Date;
  /** runtime status per language; languages without an entry count as "unknown" */
  runtimes: Partial<Record<LanguageId, RuntimeView>>;
  trusted: boolean;
  version: string;
}

/** The pack the learner's path currently follows (falls back to the first installed pack). */
export function activePathPack(registry: ContentRegistry, data: SaveData) {
  return registry.packs.find((p) => p.manifest.id === data.path.packId) ?? registry.packs[0];
}

export function buildAppState({ registry, data, now, runtimes, trusted, version }: AppStateInput): AppState {
  const nodes = computeNodeStates(registry, data);
  const summary = competenceSummary(data, registry);
  const lv = levelInfo(totalXp(data));
  const rank = rankFor(lv.level, summary);

  const packs = registry.packs.map((pack) => ({
    id: pack.manifest.id,
    title: pack.manifest.title,
    description: pack.manifest.description,
    language: pack.manifest.language,
    active: pack.manifest.id === activePathPack(registry, data)?.manifest.id,
    modules: pack.modules.map((mod) => {
      const items = mod.items.map((id) => registry.get(id)).filter((i): i is ContentItem => !!i);
      const key = moduleKey(pack.manifest.id, mod.id);
      return {
        id: mod.id,
        packId: pack.manifest.id,
        title: mod.title,
        summary: mod.summary,
        items: items.map((i) => itemSummary(i, data, nodes)),
        done: items.filter((i) => isItemDone(i, data)).length,
        total: items.length,
        skipped: data.path.skippedModules.includes(key),
        testedOut: data.path.testedOutModules.includes(key),
        placement: mod.placement,
        ...(mod.operation ? { operation: operationView(mod, registry, data) } : {}),
      };
    }),
  }));

  const trees = registry.packs.map((pack) => ({
    id: pack.skillTree.id,
    packId: pack.manifest.id,
    title: pack.skillTree.title,
    nodes: pack.skillTree.nodes.map((node) => {
      const status = nodes.get(node.id);
      const c = data.competence[node.id];
      return {
        id: node.id,
        title: node.title,
        description: node.description,
        kind: node.kind,
        icon: node.icon,
        position: node.position,
        requires: node.requires,
        state: status?.state ?? 'locked',
        competence: status?.competence ?? 0,
        mastered: status?.mastered ?? false,
        done: status?.done ?? 0,
        total: status?.total ?? 0,
        items: status?.items ?? [],
        reviewsPassed: c?.reviewsPassed ?? 0,
        ...(c?.nextReviewAt ? { nextReviewAt: c.nextReviewAt } : {}),
      };
    }),
    specializations: specializationProgress(pack, data).map((s) => ({
      id: s.def.id,
      title: s.def.title,
      description: s.def.description,
      icon: s.def.icon,
      nodes: s.def.nodes,
      independent: s.independent,
      total: s.total,
      complete: s.complete,
      chosen: data.specializations[pack.manifest.id] === s.def.id,
    })),
  }));

  const achievements = availableAchievements(registry).map((def) => achievementView(def, data.achievements[def.id]));

  const themes = THEMES.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    unlocked: isThemeUnlocked(t, data, summary),
    ...(t.unlock.type === 'skillPoints' ? { cost: t.unlock.cost } : {}),
    ...(t.unlock.type === 'milestone' ? { unlockText: t.unlock.text } : {}),
    swatch: t.swatch,
  }));

  const dailyItem = data.daily && data.daily.date === dateKey(now) ? registry.challenge(data.daily.challengeId) : undefined;
  const due = dueSkills(data, registry, now);
  const questionCount = Math.min(5, due.reduce((n, s) => n + registry.reviewQuestions(s).length, 0));

  const allItems = registry.allItems();
  const active = registry
    .allChallenges()
    .filter((c) => {
      const p = data.challenges[c.id];
      return p && !p.solvedAt && (p.runs > 0 || p.openedAt);
    })
    .sort((a, b) => (data.challenges[b.id]?.lastRunAt ?? data.challenges[b.id]?.openedAt ?? '').localeCompare(data.challenges[a.id]?.lastRunAt ?? data.challenges[a.id]?.openedAt ?? ''))
    .slice(0, 4)
    .map((c) => itemSummary(c, data, nodes));
  const recent = registry
    .allChallenges()
    .filter((c) => data.challenges[c.id]?.solvedAt)
    .sort((a, b) => (data.challenges[b.id]?.solvedAt ?? '').localeCompare(data.challenges[a.id]?.solvedAt ?? ''))
    .slice(0, 4)
    .map((c) => itemSummary(c, data, nodes));

  const pathPack = activePathPack(registry, data);
  const pathLanguage: LanguageId = pathPack?.manifest.language ?? 'python';
  const installed = new Set(registry.packs.map((p) => p.manifest.language));
  const runtimeViews = LANGUAGES.filter((l) => installed.has(l)).map(
    (language): RuntimeView => ({ ...(runtimes[language] ?? { status: 'unknown', sandbox: 'process' }), language, title: LANGUAGE_INFO[language].title }),
  );
  const runtime = runtimeViews.find((r) => r.language === pathLanguage) ?? { status: 'unknown', sandbox: 'process', language: pathLanguage, title: LANGUAGE_INFO[pathLanguage].title };
  const remainingMinutes = allItems
    .filter((i) => (!pathPack || i.packId === pathPack.manifest.id) && !isItemDone(i, data) && !isItemSkipped(i, data))
    .reduce((n, i) => n + i.minutes, 0);
  const start = nextPathItem(registry, data, nodes);
  const last = data.activity.previousActiveAt;

  return {
    version,
    profile: data.profile,
    preferences: data.preferences,
    progression: {
      xp: lv.xp,
      level: lv.level,
      xpIntoLevel: lv.xpIntoLevel,
      xpForNext: lv.xpForNext,
      progress: lv.progress,
      rank: { id: rank.current.id, title: rank.current.title },
      ...(rank.next
        ? {
            nextRank: {
              id: rank.next.rank.id,
              title: rank.next.rank.title,
              minLevel: rank.next.rank.minLevel,
              gateText: rank.next.rank.gateText,
              levelMet: rank.next.levelMet,
              gateMet: rank.next.gateMet,
            },
          }
        : {}),
      skillPoints: skillPoints(lv.level, data.unlocks.spentSkillPoints),
    },
    stats: buildStats(registry, data, now),
    packs,
    trees,
    achievements,
    themes,
    recommendation: recommend(registry, data, now, nodes),
    daily: dailyItem
      ? {
          challengeId: dailyItem.id,
          title: dailyItem.title,
          type: dailyItem.type,
          minutes: dailyItem.minutes,
          completed: data.ledger.some((e) => e.key === `daily:${dateKey(now)}`),
          xp: XP.daily,
        }
      : null,
    review: { dueSkills: due.length, questionCount, ...(nextDueAt(data) ? { nextDueAt: nextDueAt(data)! } : {}) },
    comeback: { active: isComebackActive(data, now), daysAway: last && data.activity.comebackAt ? daysBetween(last, new Date(data.activity.comebackAt)) : 0 },
    activeChallenges: active,
    recentlySolved: recent,
    portfolio: data.portfolio,
    technologies: registry.packs.map((pack) => ({
      language: pack.manifest.language,
      title: LANGUAGE_INFO[pack.manifest.language].title,
      independent: pack.skillTree.nodes.filter((n) => (data.competence[n.id]?.level ?? 0) >= COMPETENCE.independent).length,
      total: pack.skillTree.nodes.length,
    })),
    runtime,
    runtimes: runtimeViews,
    trusted,
    contentIssues: registry.issues.map((i) => `${i.packId}/${i.path}: ${i.message}`),
    modes: buildModes(registry, data, nodes),
    activeTrial: buildActiveTrial(registry, data),
    weekly: data.profile ? weeklyStatus(registry, data, now) : null,
    quickSessions: quickSessions(registry, data, now, nodes).map((s): QuickSessionView => {
      if (s.kind !== 'item') return s;
      const item = registry.get(s.itemId);
      return item ? { budget: s.budget, kind: 'item', item: itemSummary(item, data, nodes) } : { budget: s.budget, kind: 'none', reason: 'nofit' };
    }),
    capabilities: recentCapabilities(registry, data),
    insights: buildInsights(registry, data, now),
    path: {
      packId: pathPack?.manifest.id ?? '',
      language: pathLanguage,
      title: pathPack?.manifest.title ?? '',
      ...(start ? { startModule: registry.moduleOf(start)?.title ?? '' } : {}),
      remainingMinutes,
      dailyMinutes: DAILY_MINUTES[data.profile?.intensity ?? 'focused'],
      skippedModules: data.path.skippedModules,
    },
  };
}

// ------------------------------------------------------------------ lesson detail

/** Operation chains (ADR 0012): progress over the module's missions; lessons are briefings, not steps. */
function chainMissions(mod: ResolvedModule, registry: ContentRegistry): string[] {
  return mod.items.filter((id) => !!registry.challenge(id));
}

function operationView(mod: ResolvedModule, registry: ContentRegistry, data: SaveData): OperationView {
  const steps = chainMissions(mod, registry);
  const restored = steps.filter((id) => !!data.challenges[id]?.solvedAt).length;
  return { codename: mod.operation!.codename, intro: mod.operation!.intro, outro: mod.operation!.outro, steps: steps.length, restored, complete: restored === steps.length };
}

function operationStep(mod: ResolvedModule, registry: ContentRegistry, data: SaveData, challengeId: string): ChallengeView['operation'] {
  const steps = chainMissions(mod, registry);
  return { codename: mod.operation!.codename, step: steps.indexOf(challengeId) + 1, steps: steps.length, restored: steps.filter((id) => !!data.challenges[id]?.solvedAt).length };
}

export function buildLessonView(registry: ContentRegistry, data: SaveData, lesson: Lesson): LessonView {
  const nodes = computeNodeStates(registry, data);
  const progress = data.lessons[lesson.id];
  const blocks: LessonBlockView[] = lesson.blocks.map((b) => {
    if (b.type !== 'check') return b;
    return { type: 'check', id: b.id, prompt: b.prompt, options: b.options, multi: b.answer.length > 1 };
  });
  const checks: LessonView['progress']['checks'] = {};
  for (const b of lesson.blocks) {
    const state = progress?.checks[b.id];
    if (b.type === 'check' && state) {
      checks[b.id] = { correct: state.correct, attempts: state.attempts, ...(state.correct ? { explanation: b.explanation, answer: b.answer } : {}) };
    }
  }
  const mod = registry.moduleOf(lesson);
  const index = mod?.items.indexOf(lesson.id) ?? -1;
  const nextItem = index >= 0 && mod ? registry.get(mod.items[index + 1] ?? '') : undefined;
  return {
    id: lesson.id,
    title: lesson.title,
    summary: lesson.summary,
    minutes: lesson.minutes,
    skills: lesson.skills,
    moduleTitle: mod?.title ?? '',
    blocks,
    progress: { completed: !!progress?.completedAt, checks },
    ...(nextItem ? { next: itemSummary(nextItem, data, nodes) } : {}),
  };
}

// ------------------------------------------------------------------ challenge detail

export function buildChallengeView(
  registry: ContentRegistry,
  data: SaveData,
  challenge: Challenge,
  extras: { filePath?: string; lastResult?: TestRunView; now: Date },
): ChallengeView {
  const nodes = computeNodeStates(registry, data);
  const p = data.challenges[challenge.id];
  const solved = !!p?.solvedAt;
  const revealed = !!p?.revealed;
  // During a trial the mission is replayed from scratch: no solution, no explanation, no hints.
  const trialMode = data.activeTrial?.challengeId === challenge.id ? data.activeTrial.mode : undefined;
  const nightmare = trialMode === 'nightmare';
  const showSolution = (solved || revealed) && !trialMode;
  const code = isCodeChallenge(challenge) ? challenge : undefined;
  const trials = challengeTrials(challenge, data);
  const tried = code ? (p?.runs ?? 0) > 0 : (p?.answerAttempts ?? 0) > 0;
  const mod = registry.moduleOf(challenge);
  const followUp = challenge.followUp
    .map((local) => registry.challenge(`${challenge.packId}:${local}`))
    .filter((c): c is Challenge => !!c)
    .map((c) => itemSummary(c, data, nodes));
  const view: ChallengeView = {
    id: challenge.id,
    type: challenge.type,
    language: challenge.language,
    title: challenge.title,
    difficulty: challenge.difficulty,
    minutes: challenge.minutes,
    skills: challenge.skills,
    objective: challenge.objective,
    briefing: challenge.briefing,
    ...(challenge.story ? { story: challenge.story } : {}),
    examples: nightmare ? [] : code?.examples ?? [],
    hints: trialMode
      ? { total: 0, revealed: [] }
      : { total: maxHintsFor(challenge), revealed: challenge.hints.slice(0, Math.min(p?.hintsUsed ?? 0, maxHintsFor(challenge))) },
    tests: code
      ? nightmare
        ? code.tests.map((t, i) => ({ id: t.id, name: `Check ${i + 1}`, hidden: true }))
        : code.mutation
          ? mutationChecks(code)
          : code.tests.map((t) => describeTest(t, challenge.language))
      : [],
    quality: code
      ? [
          ...(challenge.language === 'typescript' ? [{ rule: 'typecheck', text: 'Strict type check passes — no type errors' }] : []),
          ...(code.mutation ? [{ rule: 'min-tests', text: minTestsRule(code.mutation.minTests) }] : []),
          ...code.quality.map((q) => ({ rule: q.rule, text: describeRule(q) })),
        ]
      : [],
    bonus: code ? code.bonus.map((b) => ({ id: b.id, title: b.title, xp: b.xp, achieved: !!p?.bonuses.includes(b.id) })) : [],
    stages: code
      ? code.stages.map((s) => ({
          id: s.id,
          title: s.title,
          briefing: s.briefing,
          passed: 0,
          total: code.tests.filter((t) => t.stage === s.id).length,
          cleared: !!p?.stagesCleared.includes(s.id),
          locked: false,
        }))
      : [],
    sequential: code?.sequential ?? false,
    ...(code?.boss ? { boss: code.boss } : {}),
    xp: { base: baseXpFor(challenge), solo: Math.max(5, Math.round((baseXpFor(challenge) * 0.5) / 5) * 5) },
    progress: {
      runs: p?.runs ?? 0,
      solved,
      solo: !!p?.solo,
      revealed,
      hintsUsed: p?.hintsUsed ?? 0,
      stagesCleared: p?.stagesCleared ?? [],
      ...(p?.lastHp !== undefined ? { lastHp: p.lastHp } : {}),
      ...(p?.defeatMs !== undefined ? { defeatMs: p.defeatMs } : {}),
      answerAttempts: p?.answerAttempts ?? 0,
    },
    canReveal: tried && !solved && !revealed && revealAllowed(challenge),
    ...(tierOf(challenge) ? { tier: tierOf(challenge)! } : {}),
    ...(showSolution
      ? {
          explanation: challenge.explanation,
          ...(code ? { solution: code.solutionCode } : {}),
          ...(isReviewChallenge(challenge) ? { solution: challenge.fixedCode } : {}),
          ...(challenge.type === 'predict-output' ? { solution: challenge.expected } : {}),
        }
      : {}),
    ...(challenge.type === 'predict-output' ? { predict: { code: challenge.snippetCode } } : {}),
    ...(challenge.type === 'quiz'
      ? {
          quiz: {
            questions: challenge.questions.map((q) => ({
              id: q.id,
              prompt: q.prompt,
              ...(q.code ? { code: q.code } : {}),
              options: q.options,
              multi: q.answer.length > 1,
            })),
          },
        }
      : {}),
    ...(extras.filePath ? { filePath: extras.filePath } : {}),
    followUp,
    ...(extras.lastResult ? { lastResult: extras.lastResult } : {}),
    moduleTitle: mod?.title ?? '',
    ...(mod?.operation ? { operation: operationStep(mod, registry, data, challenge.id) } : {}),
    bugCount: code?.bugCount ?? 0,
    isDaily: data.daily?.challengeId === challenge.id && data.daily.date === dateKey(extras.now),
    ...(trials ? { trials } : {}),
    ...(isReviewChallenge(challenge) ? { review: challengeReview(challenge, showSolution) } : {}),
    ...(code?.mutation
      ? { mutation: { fileName: `${code.mutation.module}${LANGUAGE_INFO[challenge.language].extension}`, mutants: code.mutation.mutants.length } }
      : {}),
    ...(code?.extraFiles.length ? { files: [missionFileName(challenge.localId, challenge.language), ...code.extraFiles.map((f) => f.name)] } : {}),
  };
  return view;
}

export function toReviewQuestionView(registry: ContentRegistry, q: ReviewQuestion): ReviewQuestionView {
  return {
    kind: q.kind,
    ...(q.language ? { language: q.language } : {}),
    id: q.id,
    skillId: q.skillId,
    skillTitle: registry.skillNode(q.skillId)?.title ?? q.skillId,
    sourceTitle: q.sourceTitle,
    prompt: q.prompt,
    ...(q.code ? { code: q.code } : {}),
    options: q.options,
    multi: q.answer.length > 1,
  };
}
