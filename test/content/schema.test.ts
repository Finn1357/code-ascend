/**
 * Fast content validation (no Python): every built-in pack loads without issues and meets
 * the structural requirements of Phase 1.
 */
import { describe, expect, it } from 'vitest';
import { loadPacksFromDirectory } from '../../src/core/content/nodeFs';
import { TIER_RULES } from '../../src/core/challenges/tiers';
import { isCodeChallenge } from '../../src/core/content/schema';
import { availableAchievements } from '../../src/core/achievements/definitions';
import { PACKS } from '../helpers/python';

describe('built-in content packs', async () => {
  const registry = await loadPacksFromDirectory(PACKS, 'builtin');

  it('load without any content issues', () => {
    expect(registry.issues).toEqual([]);
    expect(registry.packs.length).toBeGreaterThan(0);
  });

  it('python-core meets the Phase 1 content bar', () => {
    const pack = registry.packs.find((p) => p.manifest.id === 'python-core');
    expect(pack).toBeDefined();
    const challenges = pack!.challenges;
    expect(challenges.length).toBeGreaterThanOrEqual(20);
    expect(new Set(challenges.map((c) => c.type)).size).toBeGreaterThanOrEqual(6);
    expect(challenges.filter((c) => c.type === 'boss').length).toBeGreaterThanOrEqual(1);
    expect(challenges.filter((c) => c.type === 'project').length).toBeGreaterThanOrEqual(1);
    expect(pack!.lessons.length).toBeGreaterThanOrEqual(10);
  });

  it('javascript-core meets the Phase 2.1 content bar', () => {
    const pack = registry.packs.find((p) => p.manifest.id === 'javascript-core');
    expect(pack).toBeDefined();
    expect(pack!.manifest.language).toBe('javascript');
    const challenges = pack!.challenges;
    expect(challenges.length).toBeGreaterThanOrEqual(12);
    expect(new Set(challenges.map((c) => c.type)).size).toBeGreaterThanOrEqual(6);
    expect(challenges.filter((c) => c.type === 'boss').length).toBeGreaterThanOrEqual(1);
    expect(pack!.lessons.length).toBeGreaterThanOrEqual(6);
    expect(challenges.every((c) => c.language === 'javascript')).toBe(true);
  });

  it('typescript-core meets the Phase 2.2 content bar', () => {
    const pack = registry.packs.find((p) => p.manifest.id === 'typescript-core');
    expect(pack).toBeDefined();
    const challenges = pack!.challenges;
    expect(challenges.length).toBeGreaterThanOrEqual(10);
    expect(new Set(challenges.map((c) => c.type)).size).toBeGreaterThanOrEqual(6);
    expect(challenges.filter((c) => c.type === 'boss').length).toBe(1);
    expect(pack!.lessons.length).toBeGreaterThanOrEqual(4);
    expect(challenges.every((c) => c.language === 'typescript')).toBe(true);
  });

  it('skill ids never collide between packs', () => {
    const seen = new Map<string, string>();
    for (const pack of registry.packs) {
      for (const node of pack.skillTree.nodes) {
        expect(seen.get(node.id), `${node.id} defined in ${seen.get(node.id)} and ${pack.manifest.id}`).toBeUndefined();
        seen.set(node.id, pack.manifest.id);
      }
    }
  });

  it('every challenge has three tiered hints and an explanation', () => {
    for (const c of registry.allChallenges()) {
      // projects follow their tier's contract (independent: none, capstone: one nudge, …)
      const tier = c.type === 'project' ? (c.tier ?? 'guided') : undefined;
      expect(c.hints.length, `${c.id} hints`).toBe(tier ? TIER_RULES[tier].maxHints : 3);
      expect(c.explanation.length, `${c.id} explanation`).toBeGreaterThan(40);
    }
  });

  it('every code challenge has at least one visible and one hidden test', () => {
    for (const c of registry.allChallenges()) {
      if (!isCodeChallenge(c)) continue;
      if (c.mutation) {
        // test-writing: the checks are the mutants — at least three, each with a non-spoiling hint
        expect(c.mutation.mutants.length, `${c.id} mutants`).toBeGreaterThanOrEqual(3);
        for (const m of c.mutation.mutants) expect(m.hint, `${c.id}/${m.id} hint`).toBeTruthy();
        continue;
      }
      expect(c.tests.some((t) => !t.hidden), `${c.id} visible`).toBe(true);
      expect(c.tests.some((t) => t.hidden), `${c.id} hidden`).toBe(true);
      for (const t of c.tests.filter((x) => x.hidden)) expect(t.hint, `${c.id}/${t.id} hidden hint`).toBeTruthy();
    }
  });

  it('every skill node has content attached', () => {
    for (const node of registry.allSkillNodes()) {
      expect(registry.itemsForSkill(node.id).length, node.id).toBeGreaterThan(0);
    }
  });

  it('every lesson has at least one retrieval check', () => {
    for (const lesson of registry.allLessons()) {
      expect(lesson.blocks.some((b) => b.type === 'check'), lesson.id).toBe(true);
    }
  });

  it('makes the Phase 1 achievements achievable with installed content', () => {
    const ids = availableAchievements(registry).map((a) => a.id);
    for (const id of ['bug-hunter', 'loop-lord', 'exception-handler', 'core-breach', 'the-architect', 'oracle', 'overachiever', 'spaghetti-exterminator']) {
      expect(ids, id).toContain(id);
    }
    // Two language packs are installed, so Polyglot is achievable now.
    expect(ids).toContain('polyglot');
    const bugs = registry
      .allChallenges()
      .reduce((n, c) => n + (isCodeChallenge(c) ? (c.type === 'fix-bug' ? c.bugCount || 1 : 0) + c.stages.reduce((k, s) => k + s.bugs, 0) : 0), 0);
    expect(bugs, 'Bug Hunter needs 10 fixable bugs').toBeGreaterThanOrEqual(10);
  });
});
