/**
 * Achievement definitions. Every condition is a pure function of save data + installed content.
 * Achievements whose content is not installed are filtered out via `available`.
 * "Independence" is judged only from signals we really have: hints used and solution reveals.
 */
import type { ContentRegistry } from '../content/registry';
import { isCodeChallenge } from '../content/schema';
import { COMPETENCE } from '../learning/competence';
import type { CompetenceSummary } from '../progression/progression';
import type { SaveData } from '../storage/saveData';

export interface AchievementContext {
  data: SaveData;
  registry: ContentRegistry;
  summary: CompetenceSummary;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  hidden?: boolean;
  available?: (registry: ContentRegistry) => boolean;
  check: (ctx: AchievementContext) => boolean;
}

const hasSkill = (skillId: string) => (registry: ContentRegistry) => !!registry.skillNode(skillId);
const skillAtLeast = (ctx: AchievementContext, skillId: string, level: number) =>
  (ctx.data.competence[skillId]?.level ?? 0) >= level;

function lessonsCompleted(data: SaveData): number {
  return Object.values(data.lessons).filter((l) => l.completedAt).length;
}

function pathCompleted(ctx: AchievementContext): boolean {
  return ctx.registry.packs.some((pack) => {
    const challengesDone = pack.challenges.every((c) => !!ctx.data.challenges[c.id]?.solvedAt);
    const lessonsDone = pack.lessons.every(
      (l) => !!ctx.data.lessons[l.id]?.completedAt || ctx.data.path.testedOutModules.includes(`${l.packId}:${l.moduleId}`),
    );
    return pack.challenges.length > 0 && challengesDone && lessonsDone;
  });
}

function cleanSweep(ctx: AchievementContext): boolean {
  return ctx.registry.allModules().some((mod) => {
    const challenges = mod.items.map((id) => ctx.registry.challenge(id)).filter((c) => !!c);
    return challenges.length > 0 && challenges.every((c) => ctx.data.challenges[c.id]?.solvedAt && ctx.data.challenges[c.id]?.solo);
  });
}

function languagesWithIndependentSkills(ctx: AchievementContext, minSkills: number): number {
  let count = 0;
  for (const pack of ctx.registry.packs) {
    const independent = pack.skillTree.nodes.filter((n) => skillAtLeast(ctx, n.id, COMPETENCE.independent)).length;
    if (independent >= minSkills) count++;
  }
  return count;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'hello-world',
    title: 'Hello, World',
    description: 'Run your first program.',
    icon: 'terminal',
    check: ({ data }) => data.stats.successfulRuns >= 1,
  },
  {
    id: 'works-on-my-machine',
    title: 'It Works on My Machine',
    description: 'Pass your first challenge.',
    icon: 'check',
    check: ({ data }) => Object.values(data.challenges).some((c) => c.solvedAt),
  },
  {
    id: 'bug-hunter',
    title: 'Bug Hunter',
    description: 'Fix 10 bugs across debugging missions and boss stages.',
    icon: 'bug',
    check: ({ data }) => data.stats.bugsFixed >= 10,
  },
  {
    id: 'loop-lord',
    title: 'Loop Lord',
    description: 'Reach Independent competence in Loops.',
    icon: 'loop',
    available: hasSkill('py.loops'),
    check: (ctx) => skillAtLeast(ctx, 'py.loops', COMPETENCE.independent),
  },
  {
    id: 'exception-handler',
    title: 'Exception Handler',
    description: 'Reach Independent competence in Exceptions.',
    icon: 'shield',
    available: hasSkill('py.exceptions'),
    check: (ctx) => skillAtLeast(ctx, 'py.exceptions', COMPETENCE.independent),
  },
  {
    id: 'no-copy-no-paste',
    title: 'No Copy, No Paste',
    description: 'Solve a T2+ code mission without hints and without revealing the solution.',
    icon: 'eye-off',
    check: ({ data, registry }) =>
      registry
        .allChallenges()
        .some((c) => isCodeChallenge(c) && c.difficulty >= 2 && data.challenges[c.id]?.solvedAt && data.challenges[c.id]?.solo),
  },
  {
    id: 'spaghetti-exterminator',
    title: 'Spaghetti Exterminator',
    description: 'Pass a refactor mission including all of its code-quality checks.',
    icon: 'broom',
    available: (r) => r.allChallenges().some((c) => c.type === 'refactor'),
    check: ({ data }) => data.stats.refactorsClean >= 1,
  },
  {
    id: 'core-breach',
    title: 'Core Breach',
    description: 'Defeat your first boss.',
    icon: 'skull',
    available: (r) => r.allChallenges().some((c) => c.type === 'boss'),
    check: ({ summary }) => summary.bossesDefeated >= 1,
  },
  {
    id: 'the-architect',
    title: 'The Architect',
    description: 'Complete your first project.',
    icon: 'blueprint',
    available: (r) => r.allChallenges().some((c) => c.type === 'project'),
    check: ({ summary }) => summary.projectsCompleted >= 1,
  },
  {
    id: 'the-final-boss',
    title: 'The Final Boss',
    description: 'Complete an entire learning path.',
    icon: 'crown',
    check: pathCompleted,
  },
  {
    id: 'rise-again',
    title: 'Rise Again',
    description: 'Come back after a break of 7 days or more.',
    icon: 'sunrise',
    check: ({ data }) => !!data.activity.comebackAt,
  },
  {
    id: 'persistence-protocol',
    title: 'Persistence Protocol',
    description: 'Solve a mission after 5 or more failing test runs.',
    icon: 'flame',
    check: ({ data }) => Object.values(data.challenges).some((c) => c.solvedAt && c.failedRunsBeforeSolve >= 5),
  },
  {
    id: 'rtfm',
    title: 'RTFM',
    description: 'Complete 5 lessons.',
    icon: 'book',
    available: (r) => r.allLessons().length >= 5,
    check: ({ data }) => lessonsCompleted(data) >= 5,
  },
  {
    id: 'oracle',
    title: 'Oracle',
    description: 'Predict 5 program outputs correctly on the first try.',
    icon: 'eye',
    available: (r) => r.allChallenges().filter((c) => c.type === 'predict-output').length >= 5,
    check: ({ data }) => data.stats.predictFirstTry >= 5,
  },
  {
    id: 'memory-sync',
    title: 'Memory Sync',
    description: 'Complete your first spaced-repetition review.',
    icon: 'sync',
    check: ({ data }) => data.stats.reviewsDone >= 1,
  },
  {
    id: 'clean-sweep',
    title: 'Clean Sweep',
    description: 'Solve every mission of a module without hints.',
    icon: 'star',
    check: cleanSweep,
  },
  {
    id: 'lights-on',
    title: 'Lights On',
    description: 'Complete every mission of an operation chain.',
    icon: 'bolt',
    available: (registry) => registry.allModules().some((m) => !!m.operation),
    check: ({ registry, data }) =>
      registry.allModules().some((mod) => {
        if (!mod.operation) return false;
        const missions = mod.items.filter((id) => !!registry.challenge(id));
        return missions.length > 0 && missions.every((id) => !!data.challenges[id]?.solvedAt);
      }),
  },
  {
    id: 'overachiever',
    title: 'Overachiever',
    description: 'Complete 5 bonus objectives.',
    icon: 'bolt',
    available: (r) => r.allChallenges().reduce((n, c) => n + (isCodeChallenge(c) ? c.bonus.length : 0), 0) >= 5,
    check: ({ data }) => data.stats.bonusesCompleted >= 5,
  },
  {
    id: 'polyglot',
    title: 'Polyglot',
    description: 'Reach Independent in 3+ skills in two different languages.',
    icon: 'globe',
    available: (r) => r.languages().length >= 2,
    check: (ctx) => languagesWithIndependentSkills(ctx, 3) >= 2,
  },
  {
    id: 'git-happens',
    title: 'Git Happens',
    description: 'Complete the Git fundamentals path.',
    icon: 'branch',
    available: (r) => r.allSkillNodes().some((n) => n.id.startsWith('git.')),
    check: ({ data, registry }) =>
      registry
        .allSkillNodes()
        .filter((n) => n.id.startsWith('git.'))
        .every((n) => (data.competence[n.id]?.level ?? 0) >= COMPETENCE.independent),
  },
  // ---------------------------------------------------------------- optional modes (2.3)
  {
    id: 'overclocked',
    title: 'Overclocked',
    description: 'Finish a Speed Run of a mission you already solved.',
    icon: 'bolt',
    check: ({ data }) => Object.values(data.trials).some((t) => !!t.speedrun),
  },
  {
    id: 'new-record',
    title: 'New Record',
    description: 'Beat one of your own Speed Run times.',
    icon: 'flame',
    check: ({ data }) => Object.values(data.trials).some((t) => (t.speedrun?.improvements ?? 0) >= 1),
  },
  {
    id: 'nightmare-walker',
    title: 'Nightmare Walker',
    description: 'Clear a Nightmare trial: no hints, no test details, no solution.',
    icon: 'skull',
    available: (r) => r.allChallenges().some((c) => isCodeChallenge(c) && c.type !== 'project' && (c.type === 'boss' || c.difficulty >= 3)),
    check: ({ data }) => Object.values(data.trials).some((t) => !!t.nightmare),
  },
  {
    id: 'mutant-hunter',
    title: 'Mutant Hunter',
    description: 'Write a test suite that catches every mutant of a test-writing mission.',
    icon: 'flask',
    available: (r) => r.allChallenges().some((c) => c.type === 'test-writing'),
    check: ({ data, registry }) => registry.allChallenges().some((c) => c.type === 'test-writing' && !!data.challenges[c.id]?.solvedAt),
  },
  {
    id: 'specialist',
    title: 'Specialist',
    description: 'Reach Independent in every skill of one specialisation.',
    icon: 'crown',
    available: (r) => r.packs.some((p) => p.skillTree.specializations.length > 0),
    check: ({ data, registry }) =>
      registry.packs.some((p) => p.skillTree.specializations.some((s) => s.nodes.every((n) => (data.competence[n]?.level ?? 0) >= COMPETENCE.independent))),
  },
  {
    id: 'weekly-operator',
    title: 'Weekly Operator',
    description: 'Finish every Weekly Ops objective of one week.',
    icon: 'target',
    check: ({ data }) => data.ledger.some((e) => /^weekly:[^:]+:all$/.test(e.key)),
  },
  {
    id: 'second-opinion',
    title: 'Second Opinion',
    description: 'Complete a code review: every issue flagged, nothing invented.',
    icon: 'eye',
    available: (r) => r.allChallenges().some((c) => c.type === 'code-review'),
    check: ({ data, registry }) => registry.allChallenges().some((c) => c.type === 'code-review' && !!data.challenges[c.id]?.solvedAt),
  },
  {
    id: 'case-closed',
    title: 'Case Closed',
    description: 'Solve a Debugging Detective case from the evidence alone.',
    icon: 'target',
    available: (r) => r.allChallenges().some((c) => c.type === 'debug-detective'),
    check: ({ data, registry }) => registry.allChallenges().some((c) => c.type === 'debug-detective' && !!data.challenges[c.id]?.solvedAt),
  },
  // ---------------------------------------------------------------- hidden easter eggs
  {
    id: 'deep-thought',
    title: 'Deep Thought',
    description: 'Make a program print the answer to everything.',
    icon: 'planet',
    hidden: true,
    check: ({ data }) => data.easterEggs.includes('deep-thought'),
  },
  {
    id: 'cheat-code',
    title: 'Cheat Code Detected',
    description: 'Some codes are older than Python. No extra lives, sorry.',
    icon: 'gamepad',
    hidden: true,
    check: ({ data }) => data.easterEggs.includes('konami'),
  },
  {
    id: 'enlightened',
    title: 'Enlightened',
    description: 'Read the Zen of Python from inside a program.',
    icon: 'lotus',
    hidden: true,
    check: ({ data }) => data.easterEggs.includes('import-this'),
  },
  {
    id: 'curiosity-protocol',
    title: 'Curiosity Protocol',
    description: 'Poke the logo until it pokes back.',
    icon: 'cursor',
    hidden: true,
    check: ({ data }) => data.easterEggs.includes('logo'),
  },
];

export function availableAchievements(registry: ContentRegistry): AchievementDef[] {
  return ACHIEVEMENTS.filter((a) => !a.available || a.available(registry));
}

/** Unlocks newly met achievements (mutates `data`). Returns the newly unlocked definitions. */
export function evaluateAchievements(ctx: AchievementContext, now: Date): AchievementDef[] {
  const unlocked: AchievementDef[] = [];
  for (const def of availableAchievements(ctx.registry)) {
    if (ctx.data.achievements[def.id]) continue;
    if (def.check(ctx)) {
      ctx.data.achievements[def.id] = now.toISOString();
      unlocked.push(def);
    }
  }
  return unlocked;
}
