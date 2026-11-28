/**
 * Competence model (GAME_DESIGN.md §4). Evidence only ever raises the level; nothing is taken away.
 */
import type { ContentRegistry } from '../content/registry';
import type { CompetenceSummary } from '../progression/progression';
import type { SaveData, SkillCompetence } from '../storage/saveData';
import { addDays } from '../util/time';

export const COMPETENCE = { unknown: 0, seen: 1, understood: 2, assisted: 3, independent: 4, transfer: 5 } as const;
export const COMPETENCE_LABELS = ['Unknown', 'Seen', 'Understood', 'Assisted', 'Independent', 'Transfer'] as const;
const MAX_EVIDENCE = 24;

export interface CompetenceChange {
  skillId: string;
  before: number;
  after: number;
}

export function emptyCompetence(): SkillCompetence {
  return { level: 0, evidence: [], box: -1, reviewsPassed: 0, levelUps: [] };
}

export function recordEvidence(
  data: SaveData,
  skillId: string,
  level: number,
  source: string,
  now: Date,
): CompetenceChange | null {
  const current = data.competence[skillId] ?? emptyCompetence();
  const before = current.level;
  current.evidence.push({ level, source, at: now.toISOString() });
  if (current.evidence.length > MAX_EVIDENCE) current.evidence.splice(0, current.evidence.length - MAX_EVIDENCE);
  if (level > current.level) {
    for (let l = current.level + 1; l <= level; l++) current.levelUps.push({ level: l, at: now.toISOString() });
  }
  current.level = Math.max(current.level, level);
  if (current.level >= COMPETENCE.understood && current.box < 0) {
    current.box = 0;
    current.nextReviewAt = addDays(now, 1).toISOString();
  }
  data.competence[skillId] = current;
  return current.level !== before ? { skillId, before, after: current.level } : null;
}

export function isMastered(c: SkillCompetence | undefined): boolean {
  if (!c) return false;
  return c.level >= COMPETENCE.independent && (c.level >= COMPETENCE.transfer || c.reviewsPassed >= 2);
}

export function competenceSummary(data: SaveData, registry: ContentRegistry): CompetenceSummary {
  let independentSkills = 0;
  let masteredSkills = 0;
  for (const c of Object.values(data.competence)) {
    if (c.level >= COMPETENCE.independent) independentSkills++;
    if (isMastered(c)) masteredSkills++;
  }
  let bossesDefeated = 0;
  let projectsCompleted = 0;
  const bossLanguages = new Set<string>();
  for (const challenge of registry.allChallenges()) {
    if (!data.challenges[challenge.id]?.solvedAt) continue;
    if (challenge.type === 'boss') {
      bossesDefeated++;
      const pack = registry.packs.find((p) => p.manifest.id === challenge.packId);
      if (pack) bossLanguages.add(pack.manifest.language);
    }
    if (challenge.type === 'project') projectsCompleted++;
  }
  return { independentSkills, masteredSkills, bossesDefeated, projectsCompleted, bossLanguages: bossLanguages.size };
}
