/**
 * Recommendation engine. Every recommendation carries a reason (i18n key + params) so the learner
 * always knows *why*. Based on competence and progress, not on XP.
 */
import type { ContentRegistry } from '../content/registry';
import type { Challenge, ContentItem } from '../content/schema';
import { isCodeChallenge } from '../content/schema';
import { computeNodeStates, isItemDone, isItemSkipped, type NodeStatus } from '../skilltree/engine';
import { chosenSpecialization, nextFocusItem } from '../skilltree/specializations';
import type { SaveData } from '../storage/saveData';
import { dateKey, daysBetween, hashString } from '../util/time';
import { COMPETENCE } from './competence';
import { buildReviewSession, dueSkills } from './spacedRepetition';
import type { RecommendationView } from '../../shared/viewModels';

export const COMEBACK_DAYS = 7;

function toView(item: ContentItem, kind: RecommendationView['kind'], reason: string, params?: Record<string, string | number>): RecommendationView {
  return {
    kind,
    itemId: item.id,
    title: item.title,
    itemType: item.kind === 'lesson' ? 'lesson' : item.type,
    minutes: item.minutes,
    ...(item.kind === 'challenge' ? { difficulty: item.difficulty } : {}),
    reason,
    ...(params ? { params } : {}),
  };
}

export function isComebackActive(data: SaveData, now: Date): boolean {
  return !!data.activity.comebackAt && dateKey(new Date(data.activity.comebackAt)) === dateKey(now);
}

function pathPackId(registry: ContentRegistry, data: SaveData): string | undefined {
  return (registry.packs.find((p) => p.manifest.id === data.path.packId) ?? registry.packs[0])?.manifest.id;
}

function pathItems(registry: ContentRegistry, data: SaveData): ContentItem[] {
  const pack = registry.packs.find((p) => p.manifest.id === pathPackId(registry, data));
  if (!pack) return [];
  return pack.modules.flatMap((m) => m.items.map((id) => registry.get(id)).filter((i): i is ContentItem => !!i));
}

export function nextPathItem(registry: ContentRegistry, data: SaveData, nodes: Map<string, NodeStatus>, exclude?: string): ContentItem | undefined {
  return pathItems(registry, data).find(
    (item) => item.id !== exclude && !isItemDone(item, data) && !isItemSkipped(item, data) && nodes.get(item.skills[0] ?? '')?.state !== 'locked',
  );
}

export function recommend(
  registry: ContentRegistry,
  data: SaveData,
  now: Date,
  nodes: Map<string, NodeStatus> = computeNodeStates(registry, data),
): { primary: RecommendationView | null; alternatives: RecommendationView[] } {
  const alternatives: RecommendationView[] = [];
  let primary: RecommendationView | null = null;
  const due = dueSkills(data, registry, now);
  const packId = pathPackId(registry, data);

  // 1. Comeback: gentle refresher first.
  if (isComebackActive(data, now) && buildReviewSession(data, registry, now, true).length > 0) {
    primary = {
      kind: 'comeback',
      reason: 'rec.comeback',
      params: { days: daysBetween(data.activity.previousActiveAt ?? data.activity.comebackAt!, now) },
    };
  }

  // 2. Resume an attempted, unsolved challenge from the last 3 days.
  const resume = registry
    .allChallenges()
    .filter((c) => {
      const p = data.challenges[c.id];
      return p && !p.solvedAt && p.runs > 0 && p.lastRunAt && daysBetween(p.lastRunAt, now) <= 3;
    })
    .sort((a, b) => (data.challenges[b.id]?.lastRunAt ?? '').localeCompare(data.challenges[a.id]?.lastRunAt ?? ''))[0];
  if (resume) {
    const view = toView(resume, 'resume', 'rec.resume', { runs: data.challenges[resume.id]?.runs ?? 0 });
    if (!primary) primary = view;
    else alternatives.push(view);
  }

  // 3. Next item on the path.
  const next = nextPathItem(registry, data, nodes, resume?.id);
  if (next) {
    const kind = next.kind === 'challenge' && next.type === 'boss' ? 'boss' : next.kind === 'challenge' && next.type === 'project' ? 'project' : 'next';
    const reason = kind === 'boss' ? 'rec.boss' : kind === 'project' ? 'rec.project' : next.kind === 'lesson' ? 'rec.nextLesson' : 'rec.nextChallenge';
    const view = toView(next, kind, reason, { module: registry.moduleOf(next)?.title ?? '' });
    if (!primary) primary = view;
    else alternatives.push(view);
  }

  // 3b. Specialisation focus: a mission that trains the chosen focus area, if the path's next item does not.
  const pack = registry.packs.find((p) => p.manifest.id === packId);
  const spec = chosenSpecialization(pack, data);
  if (pack && spec) {
    const focus = nextFocusItem(registry, pack, spec, data, nodes);
    if (focus && focus.id !== next?.id && focus.id !== resume?.id) alternatives.unshift(toView(focus, 'focus', 'rec.focus', { spec: spec.title }));
  }

  // 4. Spaced review (optional).
  if (due.length > 0 && primary?.kind !== 'comeback') {
    alternatives.push({ kind: 'review', reason: 'rec.review', params: { skills: due.length } });
  }

  // 5. Recap: a skill that is stuck at "assisted" gets its lesson recommended.
  const assisted = Object.entries(data.competence).find(([, c]) => c.level === COMPETENCE.assisted);
  if (assisted) {
    const lesson = registry.itemsForSkill(assisted[0]).find((i) => i.kind === 'lesson');
    const node = registry.skillNode(assisted[0]);
    if (lesson && node) alternatives.push(toView(lesson, 'recap', 'rec.recap', { skill: node.title }));
  }

  // 6. Stretch: three solo solves in a row → offer something harder (optional, never forced).
  if (data.bests.currentSoloChain >= 3) {
    const hardest = data.bests.hardestSolo;
    const stretch = registry
      .allChallenges()
      .filter(
        (c) =>
          isCodeChallenge(c) &&
          c.packId === packId &&
          !data.challenges[c.id]?.solvedAt &&
          c.difficulty > hardest &&
          c.id !== next?.id &&
          nodes.get(c.skills[0] ?? '')?.state !== 'locked',
      )
      .sort((a, b) => a.difficulty - b.difficulty)[0];
    if (stretch) alternatives.push(toView(stretch, 'stretch', 'rec.stretch', { chain: data.bests.currentSoloChain }));
  }

  // 7. Placement for experienced learners.
  const exp = data.profile?.experience;
  if (exp === 'intermediate' || exp === 'advanced') {
    const mod = registry
      .allModules()
      .find(
        (m) =>
          m.packId === packId &&
          m.placement.length > 0 &&
          !data.path.testedOutModules.includes(`${m.packId}:${m.id}`) &&
          !m.items.every((id) => {
            const item = registry.get(id);
            return item ? isItemDone(item, data) : true;
          }),
      );
    const target = mod ? registry.get(mod.placement.find((id) => !data.challenges[id]?.solvedAt) ?? '') : undefined;
    if (mod && target) alternatives.push(toView(target, 'placement', 'rec.placement', { module: mod.title }));
  }

  if (!primary) {
    primary = { kind: 'complete', reason: 'rec.complete' };
  }
  const seen = new Set<string>();
  const unique = alternatives.filter((a) => {
    const key = `${a.kind}:${a.itemId ?? ''}`;
    if (seen.has(key) || (primary?.itemId && a.itemId === primary.itemId)) return false;
    seen.add(key);
    return true;
  });
  return { primary, alternatives: unique.slice(0, 3) };
}

/**
 * Deterministic, voluntary daily pick among unsolved, unlocked, short missions of the active path.
 * `exclude` (usually the primary recommendation) is skipped so the daily offers something different.
 */
export function dailyChallenge(registry: ContentRegistry, data: SaveData, now: Date, nodes: Map<string, NodeStatus>, exclude?: string): Challenge | null {
  const packId = pathPackId(registry, data);
  const candidates = registry
    .allChallenges()
    .filter(
      (c) =>
        c.packId === packId &&
        c.id !== exclude &&
        c.type !== 'boss' &&
        c.type !== 'project' &&
        c.minutes <= 12 &&
        !data.challenges[c.id]?.solvedAt &&
        nodes.get(c.skills[0] ?? '')?.state !== 'locked',
    );
  if (candidates.length === 0) return null;
  return candidates[hashString(`daily:${dateKey(now)}`) % candidates.length] ?? null;
}
