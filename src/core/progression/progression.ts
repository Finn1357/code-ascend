/**
 * Progression: idempotent XP ledger, level curve, ranks (level + competence gate), skill points.
 * Tuning values are documented in GAME_DESIGN.md §2–3.
 */
import { TIER_RULES, tierOf } from '../challenges/tiers';
import type { Challenge } from '../content/schema';
import type { SaveData, XpEntry } from '../storage/saveData';

// ------------------------------------------------------------------ XP ledger

export interface XpGrant {
  key: string;
  amount: number;
  reason: string;
}

/** Adds an entry unless the key already exists. Returns the grant or null (already granted). */
export function grant(data: SaveData, key: string, amount: number, reason: string, at: string): XpGrant | null {
  if (amount <= 0) return null;
  if (data.ledger.some((e) => e.key === key)) return null;
  const entry: XpEntry = { key, amount: Math.round(amount), reason, at };
  data.ledger.push(entry);
  return { key, amount: entry.amount, reason };
}

export function hasGrant(data: SaveData, key: string): boolean {
  return data.ledger.some((e) => e.key === key);
}

export function totalXp(data: Pick<SaveData, 'ledger'>): number {
  return data.ledger.reduce((sum, e) => sum + e.amount, 0);
}

// ------------------------------------------------------------------ XP values

export const XP = {
  lesson: 20,
  byDifficulty: [0, 40, 70, 110, 160, 230] as const,
  soloFactor: 0.5,
  grit: 15,
  gritThreshold: 3,
  bonusDefault: 25,
  boss: 350,
  bossStage: 60,
  project: 300,
  projectMilestone: 80,
  review: 15,
  daily: 20,
  /** first finished Speed Run of a mission (once per mission; records themselves give no XP) */
  speedrun: 15,
  /** first Nightmare clear of a mission, as a share of its base XP */
  nightmareFactor: 0.4,
} as const;

function roundTo5(n: number): number {
  return Math.max(5, Math.round(n / 5) * 5);
}

export function baseXpFor(challenge: Challenge): number {
  if (challenge.xp) return challenge.xp;
  if (challenge.type === 'boss') return XP.boss;
  if (challenge.type === 'project') return roundTo5(XP.project * TIER_RULES[tierOf(challenge) ?? 'guided'].xpFactor);
  const base = XP.byDifficulty[challenge.difficulty] ?? 40;
  if (challenge.type === 'predict-output' || challenge.type === 'quiz') return roundTo5(base * 0.5);
  return base;
}

export function soloBonusFor(challenge: Challenge): number {
  return roundTo5(baseXpFor(challenge) * XP.soloFactor);
}

export function nightmareXpFor(challenge: Challenge): number {
  return roundTo5(baseXpFor(challenge) * XP.nightmareFactor);
}

// ------------------------------------------------------------------ levels

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  return 100 + 40 * (level - 1);
}

/** Cumulative XP required to reach `level`. */
export function xpForLevel(level: number): number {
  const n = level - 1;
  return 100 * n + 20 * n * (n - 1);
}

export interface LevelInfo {
  level: number;
  xp: number;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number;
}

export function levelInfo(xp: number): LevelInfo {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const into = xp - xpForLevel(level);
  const need = xpToNext(level);
  return { level, xp, xpIntoLevel: into, xpForNext: need, progress: Math.min(1, into / need) };
}

// ------------------------------------------------------------------ ranks

export interface CompetenceSummary {
  independentSkills: number;
  masteredSkills: number;
  bossesDefeated: number;
  projectsCompleted: number;
  /** languages in which at least one boss was defeated */
  bossLanguages: number;
}

export interface RankDef {
  id: string;
  title: string;
  minLevel: number;
  gate: (c: CompetenceSummary) => boolean;
  gateText: string;
}

export const RANKS: RankDef[] = [
  { id: 'initiate', title: 'Initiate', minLevel: 1, gate: () => true, gateText: '' },
  { id: 'script-runner', title: 'Script Runner', minLevel: 4, gate: (c) => c.independentSkills >= 1, gateText: '1 skill at Independent' },
  { id: 'code-hunter', title: 'Code Hunter', minLevel: 8, gate: (c) => c.independentSkills >= 4, gateText: '4 skills at Independent' },
  { id: 'system-breaker', title: 'System Breaker', minLevel: 13, gate: (c) => c.bossesDefeated >= 1, gateText: '1 boss defeated' },
  {
    id: 'architect',
    title: 'Architect',
    minLevel: 20,
    gate: (c) => c.projectsCompleted >= 1 && c.independentSkills >= 10,
    gateText: '1 project completed and 10 skills at Independent',
  },
  {
    id: 'code-phantom',
    title: 'Code Phantom',
    minLevel: 28,
    gate: (c) => c.bossesDefeated >= 3 && c.independentSkills >= 15,
    gateText: '3 bosses defeated and 15 skills at Independent',
  },
  { id: 'cyber-overlord', title: 'Cyber Overlord', minLevel: 36, gate: (c) => c.bossLanguages >= 2, gateText: 'bosses defeated in 2 languages' },
  {
    id: 'the-singularity',
    title: 'The Singularity',
    minLevel: 45,
    gate: (c) => c.projectsCompleted >= 3 && c.masteredSkills >= 25,
    gateText: '3 projects completed and 25 skills Mastered',
  },
];

export interface RankInfo {
  current: RankDef;
  next?: { rank: RankDef; levelMet: boolean; gateMet: boolean };
}

export function rankFor(level: number, competence: CompetenceSummary): RankInfo {
  let index = 0;
  for (let i = 0; i < RANKS.length; i++) {
    const rank = RANKS[i]!;
    if (level >= rank.minLevel && rank.gate(competence)) index = i;
    else break;
  }
  const current = RANKS[index]!;
  const nextRank = RANKS[index + 1];
  return {
    current,
    ...(nextRank
      ? { next: { rank: nextRank, levelMet: level >= nextRank.minLevel, gateMet: nextRank.gate(competence) } }
      : {}),
  };
}

// ------------------------------------------------------------------ skill points

export function skillPoints(level: number, spent: number): { earned: number; spent: number; available: number } {
  const earned = Math.max(0, level - 1);
  return { earned, spent, available: Math.max(0, earned - spent) };
}
