/**
 * Specialisations (milestone 2.4): optional focus areas inside a course's skill tree.
 * Choosing one changes nothing about access or rewards — it highlights its nodes and lets the
 * recommendation engine suggest matching missions. Completion is judged by competence, not XP.
 */
import type { ContentRegistry } from '../content/registry';
import type { ContentItem, ResolvedPack, SpecializationDef } from '../content/schema';
import { COMPETENCE } from '../learning/competence';
import type { SaveData } from '../storage/saveData';
import { isItemDone, isItemSkipped, type NodeStatus } from './engine';

export interface SpecializationProgress {
  def: SpecializationDef;
  /** nodes at competence "independent" or higher */
  independent: number;
  total: number;
  complete: boolean;
}

export function specializationProgress(pack: ResolvedPack, data: SaveData): SpecializationProgress[] {
  return pack.skillTree.specializations.map((def) => {
    const independent = def.nodes.filter((n) => (data.competence[n]?.level ?? 0) >= COMPETENCE.independent).length;
    return { def, independent, total: def.nodes.length, complete: independent === def.nodes.length };
  });
}

export function chosenSpecialization(pack: ResolvedPack | undefined, data: SaveData): SpecializationDef | undefined {
  if (!pack) return undefined;
  const id = data.specializations[pack.manifest.id];
  return id ? pack.skillTree.specializations.find((s) => s.id === id) : undefined;
}

/** The first open, unlocked item of the course (in path order) that trains the chosen specialisation. */
export function nextFocusItem(registry: ContentRegistry, pack: ResolvedPack, spec: SpecializationDef, data: SaveData, nodes: Map<string, NodeStatus>): ContentItem | undefined {
  const focus = new Set(spec.nodes);
  for (const mod of pack.modules) {
    for (const id of mod.items) {
      const item = registry.get(id);
      const primary = item?.skills[0] ?? '';
      if (!item || !focus.has(primary)) continue;
      if (isItemDone(item, data) || isItemSkipped(item, data) || nodes.get(primary)?.state === 'locked') continue;
      return item;
    }
  }
  return undefined;
}
