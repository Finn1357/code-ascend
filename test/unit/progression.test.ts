import { describe, expect, it } from 'vitest';
import { RANKS, grant, levelInfo, rankFor, skillPoints, totalXp, xpForLevel, xpToNext } from '../../src/core/progression/progression';
import { createEmptySave } from '../../src/core/storage/saveData';

const none = { independentSkills: 0, masteredSkills: 0, bossesDefeated: 0, projectsCompleted: 0, bossLanguages: 0 };

describe('XP ledger', () => {
  it('grants each key exactly once (anti-farming)', () => {
    const data = createEmptySave();
    expect(grant(data, 'solve:x', 70, 'Solved', 't')).not.toBeNull();
    expect(grant(data, 'solve:x', 70, 'Solved again', 't')).toBeNull();
    expect(grant(data, 'solve:x', 700, 'Different amount, same key', 't')).toBeNull();
    expect(totalXp(data)).toBe(70);
    expect(data.ledger).toHaveLength(1);
  });

  it('ignores non-positive grants', () => {
    const data = createEmptySave();
    expect(grant(data, 'k', 0, 'zero', 't')).toBeNull();
    expect(grant(data, 'k2', -5, 'negative', 't')).toBeNull();
    expect(totalXp(data)).toBe(0);
  });
});

describe('level curve', () => {
  it('matches the documented formula', () => {
    expect(xpToNext(1)).toBe(100);
    expect(xpToNext(2)).toBe(140);
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(240);
    expect(xpForLevel(14)).toBe(100 * 13 + 20 * 13 * 12);
  });

  it('derives level and progress from total XP', () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, xpIntoLevel: 0, xpForNext: 100 });
    expect(levelInfo(99).level).toBe(1);
    expect(levelInfo(100)).toMatchObject({ level: 2, xpIntoLevel: 0 });
    expect(levelInfo(250)).toMatchObject({ level: 3, xpIntoLevel: 10, xpForNext: 180 });
  });
});

describe('ranks', () => {
  it('requires level AND competence gate', () => {
    expect(rankFor(50, none).current.id).toBe('initiate');
    expect(rankFor(4, { ...none, independentSkills: 1 }).current.id).toBe('script-runner');
    expect(rankFor(3, { ...none, independentSkills: 9 }).current.id).toBe('initiate');
  });

  it('reports what the next rank needs', () => {
    const info = rankFor(5, { ...none, independentSkills: 1 });
    expect(info.current.id).toBe('script-runner');
    expect(info.next).toMatchObject({ levelMet: false, gateMet: false });
    expect(info.next?.rank.id).toBe('code-hunter');
  });

  it('defines the eight ranks from the brief in order', () => {
    expect(RANKS.map((r) => r.title)).toEqual([
      'Initiate',
      'Script Runner',
      'Code Hunter',
      'System Breaker',
      'Architect',
      'Code Phantom',
      'Cyber Overlord',
      'The Singularity',
    ]);
  });
});

describe('skill points', () => {
  it('earns one per level gained and never goes negative', () => {
    expect(skillPoints(1, 0)).toEqual({ earned: 0, spent: 0, available: 0 });
    expect(skillPoints(5, 2)).toEqual({ earned: 4, spent: 2, available: 2 });
    expect(skillPoints(2, 9).available).toBe(0);
  });
});
