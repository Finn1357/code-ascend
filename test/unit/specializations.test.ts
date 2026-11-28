/** Specialisations (milestone 2.4): choice, recommendation focus, achievement, validation. */
import { beforeAll, describe, expect, it } from 'vitest';
import { availableAchievements } from '../../src/core/achievements/definitions';
import { loadPacksFromDirectory } from '../../src/core/content/nodeFs';
import type { ContentRegistry } from '../../src/core/content/registry';
import { GameError, GameService } from '../../src/core/game/gameService';
import { COMPETENCE } from '../../src/core/learning/competence';
import { recommend } from '../../src/core/learning/recommendations';
import { buildAppState } from '../../src/core/state/views';
import { createEmptySave } from '../../src/core/storage/saveData';
import { fixtureRegistry } from '../helpers/fixture';
import { PACKS } from '../helpers/python';

let registry: ContentRegistry;
const now = new Date(2026, 10, 29, 10);

beforeAll(async () => {
  registry = await loadPacksFromDirectory(PACKS, 'builtin');
});

function freshGame() {
  const game = new GameService(createEmptySave(), registry, () => now);
  game.completeOnboarding({
    callsign: 'Ada',
    experience: 'intermediate',
    primaryLanguage: 'python',
    goals: [],
    intensity: 'focused',
    interests: [],
    uiLanguage: 'en',
    storyMode: true,
    nexusPersonality: 'operator',
    // skip the first three Python modules so later skills are unlocked
    skipModules: registry
      .allModules()
      .filter((m) => m.packId === 'python-core')
      .slice(0, 3)
      .map((m) => `${m.packId}:${m.id}`),
  });
  return game;
}

describe('specialisations', () => {
  it('every built-in course offers at least two, each with valid nodes', () => {
    expect(registry.issues).toEqual([]);
    for (const pack of registry.packs) {
      expect(pack.skillTree.specializations.length, pack.manifest.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('can be chosen, shown, changed and cleared per course', () => {
    const game = freshGame();
    game.chooseSpecialization('python-core', 'data-wrangler');
    game.chooseSpecialization('javascript-core', 'bug-hunter');
    let state = buildAppState({ registry, data: game.snapshot, now, runtimes: {}, trusted: true, version: 't' });
    const py = state.trees.find((t) => t.packId === 'python-core')!;
    expect(py.specializations.filter((s) => s.chosen).map((s) => s.id)).toEqual(['data-wrangler']);
    expect(state.trees.find((t) => t.packId === 'javascript-core')!.specializations.find((s) => s.chosen)?.id).toBe('bug-hunter');
    game.chooseSpecialization('python-core', null);
    state = buildAppState({ registry, data: game.snapshot, now, runtimes: {}, trusted: true, version: 't' });
    expect(state.trees.find((t) => t.packId === 'python-core')!.specializations.some((s) => s.chosen)).toBe(false);
    expect(() => game.chooseSpecialization('python-core', 'astronaut')).toThrow(GameError);
    expect(() => game.chooseSpecialization('cobol-core', null)).toThrow(GameError);
  });

  it('adds a focus recommendation that trains the chosen area', () => {
    const game = freshGame();
    const before = recommend(registry, game.snapshot, now);
    expect(before.alternatives.some((a) => a.kind === 'focus')).toBe(false);
    game.chooseSpecialization('python-core', 'data-wrangler');
    const after = recommend(registry, game.snapshot, now);
    const focus = after.alternatives.find((a) => a.kind === 'focus');
    expect(focus).toBeDefined();
    expect(focus?.params).toEqual({ spec: 'Data Wrangler' });
    const item = registry.get(focus!.itemId!);
    expect(['py.lists', 'py.dicts', 'py.comprehensions', 'core.algorithms']).toContain(item?.skills[0]);
    expect(focus?.itemId).not.toBe(after.primary?.itemId);
  });

  it('unlocks Specialist when every skill of one area is independent', () => {
    const game = freshGame();
    expect(availableAchievements(registry).map((a) => a.id)).toContain('specialist');
    for (const node of ['ts.narrowing', 'ts.null-safety', 'ts.code-reading']) {
      game.snapshot.competence[node] = { level: COMPETENCE.independent, evidence: [], box: -1, reviewsPassed: 0, levelUps: [] };
    }
    game.chooseSpecialization('typescript-core', 'type-guardian'); // any transaction evaluates achievements
    expect(game.snapshot.achievements['specialist']).toBeDefined();
    const state = buildAppState({ registry, data: game.snapshot, now, runtimes: {}, trusted: true, version: 't' });
    expect(state.trees.find((t) => t.packId === 'typescript-core')!.specializations.find((s) => s.id === 'type-guardian')).toMatchObject({ complete: true, independent: 3, total: 3 });
  });

  it('rejects specialisations that name unknown nodes', async () => {
    const tree = JSON.stringify({
      id: 'fx-tree',
      title: 'Fixture',
      nodes: [
        { id: 'fx.basics', title: 'Basics', description: 'd', position: { x: 0, y: 0 } },
        { id: 'fx.loops', title: 'Loops', description: 'd', position: { x: 1, y: 0 }, requires: ['fx.basics'] },
        { id: 'fx.boss', kind: 'boss', title: 'Boss', description: 'd', position: { x: 0, y: 1 }, requires: ['fx.loops'] },
      ],
      specializations: [{ id: 'ghost', title: 'Ghost', description: 'd', nodes: ['fx.basics', 'fx.nowhere'] }],
    });
    const fx = await fixtureRegistry({ 'tree.json': tree });
    expect(fx.issues.map((i) => i.message)).toContain('specialization "ghost" names unknown node "fx.nowhere"');
  });
});
