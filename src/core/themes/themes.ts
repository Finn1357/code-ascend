/**
 * Theme catalogue + unlock rules. Themes are cosmetic and never gate learning.
 * Token values live in src/webview/design/themes.css.
 */
import type { CompetenceSummary } from '../progression/progression';
import type { SaveData } from '../storage/saveData';

export type ThemeUnlock =
  | { type: 'default' }
  | { type: 'skillPoints'; cost: number }
  | { type: 'milestone'; text: string; check: (data: SaveData, summary: CompetenceSummary) => boolean };

export interface ThemeDef {
  id: string;
  title: string;
  description: string;
  swatch: string[];
  unlock: ThemeUnlock;
}

export const THEMES: ThemeDef[] = [
  {
    id: 'void',
    title: 'Void',
    description: 'OLED black. Neon green, electric purple, cyber cyan.',
    swatch: ['#000000', '#39ff88', '#b46bff', '#22e5ff'],
    unlock: { type: 'default' },
  },
  {
    id: 'minimal',
    title: 'Minimal Professional',
    description: 'Follows your VS Code colours. No glow, no glitch. Works with light and high-contrast themes.',
    swatch: ['#1e1e1e', '#d4d4d4', '#0e639c', '#3794ff'],
    unlock: { type: 'default' },
  },
  {
    id: 'neon-district',
    title: 'Neon District',
    description: 'Magenta signs reflected in wet streets.',
    swatch: ['#06030f', '#ff2bd6', '#22e5ff', '#ffe14d'],
    unlock: { type: 'skillPoints', cost: 2 },
  },
  {
    id: 'midnight-protocol',
    title: 'Midnight Protocol',
    description: 'Deep blue operations room at 03:00.',
    swatch: ['#03050d', '#6b8cff', '#a67bff', '#38e1ff'],
    unlock: { type: 'skillPoints', cost: 2 },
  },
  {
    id: 'retro-terminal',
    title: 'Retro Terminal',
    description: 'Amber phosphor and scanlines.',
    swatch: ['#0a0600', '#ffb000', '#ff7a00', '#ffd27a'],
    unlock: {
      type: 'milestone',
      text: 'Complete 5 lessons',
      check: (data) => Object.values(data.lessons).filter((l) => l.completedAt).length >= 5,
    },
  },
  {
    id: 'matrix',
    title: 'Matrix',
    description: 'Green rain. You know the one.',
    swatch: ['#000000', '#00ff41', '#0aff9d', '#b6ffb0'],
    unlock: { type: 'milestone', text: 'Defeat a boss', check: (_data, s) => s.bossesDefeated >= 1 },
  },
  {
    id: 'arctic',
    title: 'Arctic System',
    description: 'Ice-cold clarity.',
    swatch: ['#02070a', '#7ff0ff', '#b8c7ff', '#e9fbff'],
    unlock: { type: 'milestone', text: 'Complete a project', check: (_data, s) => s.projectsCompleted >= 1 },
  },
  {
    id: 'blood-moon',
    title: 'Blood Moon',
    description: 'Crimson and ember for the relentless.',
    swatch: ['#080203', '#ff3355', '#ff8a3d', '#ffd166'],
    unlock: { type: 'milestone', text: 'Solve 10 missions solo', check: (data) => data.stats.soloSolves >= 10 },
  },
];

export function themeDef(id: string): ThemeDef | undefined {
  return THEMES.find((t) => t.id === id);
}

export function isThemeUnlocked(theme: ThemeDef, data: SaveData, summary: CompetenceSummary): boolean {
  if (theme.unlock.type === 'default') return true;
  if (data.unlocks.themes.includes(theme.id)) return true;
  if (theme.unlock.type === 'milestone') return theme.unlock.check(data, summary);
  return false;
}

/** Milestone themes that just became available (for reward announcements). */
export function newlyUnlockedMilestoneThemes(before: SaveData, after: SaveData, sBefore: CompetenceSummary, sAfter: CompetenceSummary): string[] {
  return THEMES.filter(
    (t) => t.unlock.type === 'milestone' && !isThemeUnlocked(t, before, sBefore) && isThemeUnlocked(t, after, sAfter),
  ).map((t) => t.title);
}
