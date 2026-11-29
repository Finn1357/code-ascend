/** Short sessions and capabilities (0.9.0): suggestions per rough time budget, competence phrased as skills. */
import { beforeAll, describe, expect, it } from 'vitest';
import { loadPacksFromDirectory } from '../../src/core/content/nodeFs';
import type { ContentRegistry } from '../../src/core/content/registry';
import { quickSessions, recentCapabilities } from '../../src/core/learning/sessions';
import { createEmptySave } from '../../src/core/storage/saveData';
import { PACKS } from '../helpers/python';

let registry: ContentRegistry;
const now = new Date(2026, 10, 29, 10);

beforeAll(async () => {
  registry = await loadPacksFromDirectory(PACKS, 'builtin');
});

describe('quick sessions', () => {
  it('suggests one open item per budget that fits the time, each item once', () => {
    const data = createEmptySave();
    data.path.packId = 'python-core';
    const sessions = quickSessions(registry, data, now);
    expect(sessions.map((s) => s.budget)).toEqual([5, 15, 30, 60]);
    const ids = sessions.filter((s) => s.kind === 'item').map((s) => (s.kind === 'item' ? s.itemId : ''));
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of sessions) {
      if (s.kind !== 'item' || s.budget === 60) continue;
      expect(registry.get(s.itemId)!.minutes).toBeLessThanOrEqual(s.budget);
    }
  });

  it('never suggests something done, skipped or locked', () => {
    const data = createEmptySave();
    data.path.packId = 'python-core';
    const first = quickSessions(registry, data, now).find((s) => s.budget === 5);
    expect(first?.kind).toBe('item');
    if (first?.kind !== 'item') return;
    if (registry.lesson(first.itemId)) data.lessons[first.itemId] = { completedAt: now.toISOString(), checks: {} } as never;
    else data.challenges[first.itemId] = { solvedAt: now.toISOString() } as never;
    const again = quickSessions(registry, data, now).find((s) => s.budget === 5);
    expect(again?.kind === 'item' && again.itemId).not.toBe(first.itemId);
    // a fresh save has the project node locked, so the long slot cannot offer the project yet
    const long = quickSessions(registry, createEmptySave(), now).find((s) => s.budget === 60);
    if (long?.kind === 'item') expect(registry.challenge(long.itemId)?.type).not.toBe('project');
  });

  it('offers Memory Sync for five minutes when skills are due', () => {
    const data = createEmptySave();
    data.competence['py.syntax'] = { level: 2, evidence: [], levelUps: [{ level: 2, at: '2026-11-01T10:00:00.000Z' }], box: 1, nextReviewAt: '2026-11-02T10:00:00.000Z' } as never;
    const five = quickSessions(registry, data, now)[0];
    expect(five).toMatchObject({ budget: 5, kind: 'review' });
  });
});

describe('capabilities', () => {
  it('lists the newest level-ups with the skill description, newest first', () => {
    const data = createEmptySave();
    data.competence['py.strings'] = { level: 3, evidence: [], levelUps: [{ level: 2, at: '2026-11-20T10:00:00.000Z' }, { level: 3, at: '2026-11-25T10:00:00.000Z' }] } as never;
    data.competence['py.loops'] = { level: 2, evidence: [], levelUps: [{ level: 2, at: '2026-11-27T10:00:00.000Z' }] } as never;
    data.competence['py.syntax'] = { level: 1, evidence: [], levelUps: [{ level: 1, at: '2026-11-28T10:00:00.000Z' }] } as never;
    const caps = recentCapabilities(registry, data);
    expect(caps.map((c) => [c.skillId, c.level])).toEqual([
      ['py.loops', 2],
      ['py.strings', 3],
    ]);
    expect(caps[0]!.description).toBe(registry.skillNode('py.loops')!.description);
  });
});

describe('quick session reasons', () => {
  it('says "locked" when the rest of the course waits for the step above', () => {
    // a fresh save: only the first items are open, everything else is locked behind them
    const data = createEmptySave();
    data.path.packId = 'python-core';
    const reasons = quickSessions(registry, data, now).filter((s) => s.kind === 'none').map((s) => (s.kind === 'none' ? s.reason : ''));
    expect(reasons.length).toBeGreaterThan(0);
    expect(new Set(reasons)).toEqual(new Set(['locked']));
  });
});
