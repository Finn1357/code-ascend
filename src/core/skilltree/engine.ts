/**
 * Skill tree engine: derives node and item states from content + save data.
 */
import type { ContentRegistry } from '../content/registry';
import type { ContentItem } from '../content/schema';
import { isMastered } from '../learning/competence';
import type { SaveData } from '../storage/saveData';
import type { ItemStatus, NodeState } from '../../shared/viewModels';

export interface NodeStatus {
  id: string;
  state: NodeState;
  competence: number;
  mastered: boolean;
  done: number;
  total: number;
  items: string[];
}

export function isItemDone(item: ContentItem, data: SaveData): boolean {
  return item.kind === 'lesson' ? !!data.lessons[item.id]?.completedAt : !!data.challenges[item.id]?.solvedAt;
}

export function moduleKey(packId: string, moduleId: string): string {
  return `${packId}:${moduleId}`;
}

export function isItemSkipped(item: ContentItem, data: SaveData): boolean {
  const key = moduleKey(item.packId, item.moduleId);
  return data.path.skippedModules.includes(key) || data.path.testedOutModules.includes(key);
}

export function isItemStarted(item: ContentItem, data: SaveData): boolean {
  if (item.kind === 'lesson') return !!data.lessons[item.id];
  const p = data.challenges[item.id];
  return !!p && (p.runs > 0 || !!p.openedAt || p.answerAttempts > 0);
}

export function computeNodeStates(registry: ContentRegistry, data: SaveData): Map<string, NodeStatus> {
  const result = new Map<string, NodeStatus>();
  const nodes = registry.allSkillNodes();
  const satisfied = new Map<string, boolean>();

  for (const node of nodes) {
    const items = registry.itemsForSkill(node.id);
    const done = items.filter((i) => isItemDone(i, data)).length;
    satisfied.set(node.id, items.length > 0 && items.every((i) => isItemDone(i, data) || isItemSkipped(i, data)));
    const competence = data.competence[node.id];
    result.set(node.id, {
      id: node.id,
      state: 'available',
      competence: competence?.level ?? 0,
      mastered: isMastered(competence),
      done,
      total: items.length,
      items: items.map((i) => i.id),
    });
  }

  for (const node of nodes) {
    const status = result.get(node.id)!;
    const items = registry.itemsForSkill(node.id);
    if (node.requires.some((req) => !satisfied.get(req))) status.state = 'locked';
    else if (satisfied.get(node.id)) status.state = status.done === status.total && status.mastered ? 'mastered' : 'completed';
    else if (status.competence > 0 || items.some((i) => isItemStarted(i, data))) status.state = 'in-progress';
    else status.state = 'available';
  }
  return result;
}

export function itemStatus(item: ContentItem, data: SaveData, nodes: Map<string, NodeStatus>): ItemStatus {
  if (isItemDone(item, data)) return 'completed';
  if (isItemSkipped(item, data)) return 'skipped';
  if (nodes.get(item.skills[0] ?? '')?.state === 'locked') return 'locked';
  return isItemStarted(item, data) ? 'in-progress' : 'available';
}
