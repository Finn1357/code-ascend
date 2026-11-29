/** Operation chains (0.9.0, ADR 0012): framing and progress on top of modules — no second mission engine. */
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { availableAchievements, evaluateAchievements } from '../../src/core/achievements/definitions';
import { loadPacksFromDirectory } from '../../src/core/content/nodeFs';
import { loadPack, type FsLike } from '../../src/core/content/packLoader';
import type { ContentRegistry } from '../../src/core/content/registry';
import { competenceSummary } from '../../src/core/learning/competence';
import { buildAppState, buildChallengeView } from '../../src/core/state/views';
import { createEmptySave, type SaveData } from '../../src/core/storage/saveData';
import { PACKS } from '../helpers/python';

let registry: ContentRegistry;
const now = new Date(2026, 10, 29, 10);
const CHAIN = 'python-core:operation-blackout';

beforeAll(async () => {
  registry = await loadPacksFromDirectory(PACKS, 'builtin');
});

function solve(data: SaveData, ids: string[]): SaveData {
  for (const id of ids) data.challenges[id] = { ...(data.challenges[id] ?? {}), solvedAt: now.toISOString() } as SaveData['challenges'][string];
  return data;
}

const missions = () => registry.module('python-core', 'operation-blackout')!.items.filter((id) => !!registry.challenge(id));

describe('operation chains', () => {
  it('Operation Blackout is a chain of six missions with a semi-guided finale', () => {
    const mod = registry.module('python-core', 'operation-blackout');
    expect(mod?.operation?.codename).toBe('BLACKOUT');
    expect(missions()).toHaveLength(6);
    const finale = registry.challenge(missions()[5]!);
    expect(finale).toMatchObject({ type: 'project', tier: 'semi-guided' });
  });

  it('shows progress on the module and the step on every mission', () => {
    const data = solve(createEmptySave(), missions().slice(0, 2));
    const state = buildAppState({ registry, data, now, runtimes: {}, trusted: true, version: 'test' });
    const view = state.packs.find((p) => p.id === 'python-core')!.modules.find((m) => `${m.packId}:${m.id}` === CHAIN)!;
    expect(view.operation).toMatchObject({ codename: 'BLACKOUT', steps: 6, restored: 2, complete: false });

    const third = registry.challenge(missions()[2]!)!;
    expect(buildChallengeView(registry, data, third, { now }).operation).toEqual({ codename: 'BLACKOUT', step: 3, steps: 6, restored: 2 });
    // missions outside a chain carry no operation
    expect(buildChallengeView(registry, data, registry.challenge('python-core:echo-chamber')!, { now }).operation).toBeUndefined();
  });

  it('missions of a chain are not locked by each other — only by their skill node', () => {
    const data = createEmptySave();
    const state = buildAppState({ registry, data, now, runtimes: {}, trusted: true, version: 'test' });
    const items = state.packs.find((p) => p.id === 'python-core')!.modules.find((m) => `${m.packId}:${m.id}` === CHAIN)!.items;
    // the first five share one node, so they are all in the same state; the finale has its own node
    expect(new Set(items.slice(0, 5).map((i) => i.status)).size).toBe(1);
  });

  it('awards Lights On only when every mission of a chain is solved', () => {
    expect(availableAchievements(registry).some((a) => a.id === 'lights-on')).toBe(true);
    const unlocked = (data: SaveData) => evaluateAchievements({ data, registry, summary: competenceSummary(data, registry) }, now).map((a) => a.id);
    expect(unlocked(solve(createEmptySave(), missions().slice(0, 5)))).not.toContain('lights-on');
    expect(unlocked(solve(createEmptySave(), missions()))).toContain('lights-on');
  });

  it('rejects a chain with fewer than three missions and an invalid codename', async () => {
    const root = path.join(PACKS, 'python-core');
    const override = (rel: string, text: string): FsLike => ({
      readText: async (p) => (p === rel ? text : fsp.readFile(path.join(root, p), 'utf8')),
      exists: async (p) => p === rel || !!(await fsp.stat(path.join(root, p)).catch(() => null)),
    });
    const rel = 'modules/08-operation-blackout/module.json';
    const mod = JSON.parse(await fsp.readFile(path.join(root, rel), 'utf8'));
    const short = await loadPack(override(rel, JSON.stringify({ ...mod, items: mod.items.slice(0, 2) })), 'builtin');
    expect(short.issues.map((i) => i.message).join('\n')).toMatch(/operation chain needs at least three missions/);
    const lower = await loadPack(override(rel, JSON.stringify({ ...mod, operation: { ...mod.operation, codename: 'blackout' } })), 'builtin');
    expect(lower.issues.map((i) => i.message).join('\n')).toMatch(/codename/);
  });
});
