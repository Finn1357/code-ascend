/**
 * Short sessions and visible capabilities (0.9.0).
 *
 * - `quickSessions`: one sensible next step per time budget (about 5, 15, 30 or 60+ minutes), taken from the
 *   active learning path. Budgets are rough guides from the content's own `minutes` — there is no timer,
 *   no countdown and no penalty for taking longer.
 * - `recentCapabilities`: the latest competence levels reached, phrased as what the learner can now do
 *   (the skill node's description), not as XP.
 */
import type { ContentRegistry } from '../content/registry';
import type { ContentItem } from '../content/schema';
import { computeNodeStates, isItemDone, isItemSkipped, type NodeStatus } from '../skilltree/engine';
import type { SaveData } from '../storage/saveData';
import { dueSkills } from './spacedRepetition';

export const SESSION_BUDGETS = [5, 15, 30, 60] as const;
export type SessionBudget = (typeof SESSION_BUDGETS)[number];

export type QuickSession =
  | { budget: SessionBudget; kind: 'review'; dueSkills: number }
  | { budget: SessionBudget; kind: 'item'; itemId: string }
  /** nofit: open items exist, none fits this budget · locked: the rest unlocks with the steps above · done: nothing left */
  | { budget: SessionBudget; kind: 'none'; reason: 'nofit' | 'locked' | 'done' };

const LONG = new Set(['project', 'boss']);

function remainingPathItems(registry: ContentRegistry, data: SaveData): ContentItem[] {
  const pack = registry.packs.find((p) => p.manifest.id === data.path.packId) ?? registry.packs[0];
  if (!pack) return [];
  return pack.modules
    .flatMap((m) => m.items.map((id) => registry.get(id)).filter((i): i is ContentItem => !!i))
    .filter((item) => !isItemDone(item, data) && !isItemSkipped(item, data));
}

const typeOf = (item: ContentItem) => (item.kind === 'lesson' ? 'lesson' : item.type);

/** One suggestion per budget; each item is suggested for one budget at most. */
export function quickSessions(registry: ContentRegistry, data: SaveData, now: Date, nodes: Map<string, NodeStatus> = computeNodeStates(registry, data)): QuickSession[] {
  const remaining = remainingPathItems(registry, data);
  const open = remaining.filter((item) => nodes.get(item.skills[0] ?? '')?.state !== 'locked');
  const used = new Set<string>();
  const none = (budget: SessionBudget): QuickSession => ({
    budget,
    kind: 'none',
    reason: open.some((i) => !used.has(i.id)) ? 'nofit' : remaining.length > open.length ? 'locked' : 'done',
  });
  const pick = (fits: (item: ContentItem) => boolean) => {
    const item = open.find((i) => !used.has(i.id) && fits(i));
    if (item) used.add(item.id);
    return item;
  };
  const due = dueSkills(data, registry, now).length;
  const out: QuickSession[] = [];
  for (const budget of SESSION_BUDGETS) {
    if (budget === 5 && due > 0) {
      out.push({ budget, kind: 'review', dueSkills: due });
      continue;
    }
    let item: ContentItem | undefined;
    if (budget === 60) {
      // the long slot is for real projects and bosses; otherwise the longest open item
      item = pick((i) => LONG.has(typeOf(i))) ?? pick((i) => i.minutes > 30);
    } else {
      const lower = budget === 5 ? 0 : budget === 15 ? 5 : 15;
      // prefer something that uses the time well, then anything that fits
      item = pick((i) => !LONG.has(typeOf(i)) && i.minutes > lower && i.minutes <= budget) ?? pick((i) => !LONG.has(typeOf(i)) && i.minutes <= budget);
    }
    out.push(item ? { budget, kind: 'item', itemId: item.id } : none(budget));
  }
  return out;
}

export interface Capability {
  skillId: string;
  title: string;
  description: string;
  level: number;
  at: string;
}

/** The most recent competence level-ups (level 2 "understood" and above), newest first, one per skill. */
export function recentCapabilities(registry: ContentRegistry, data: SaveData, limit = 3): Capability[] {
  const events: Capability[] = [];
  for (const [skillId, competence] of Object.entries(data.competence)) {
    const node = registry.skillNode(skillId);
    if (!node) continue;
    const latest = [...competence.levelUps].filter((u) => u.level >= 2).sort((a, b) => b.at.localeCompare(a.at))[0];
    if (latest) events.push({ skillId, title: node.title, description: node.description, level: latest.level, at: latest.at });
  }
  return events.sort((a, b) => b.at.localeCompare(a.at) || b.level - a.level).slice(0, limit);
}
