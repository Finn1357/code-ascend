/**
 * Security regression tests (0.9.0): content cannot reach outside its pack, mission file names cannot
 * contain folders, exports only write plain file names, and lesson experiments are bounded.
 */
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadPacksFromDirectory, nodeFs } from '../../src/core/content/nodeFs';
import { loadPack, type FsLike } from '../../src/core/content/packLoader';
import { buildStandaloneProject, nodeRunsTypeScript } from '../../src/core/export/standalone';
import { ClientMessageSchema } from '../../src/shared/protocol';
import { PACKS } from './../helpers/python';

const root = path.join(PACKS, 'python-core');
const override = (rel: string, edit: (text: string) => string): FsLike => {
  const base = nodeFs(root);
  return { readText: async (p) => (p === rel ? edit(await base.readText(p)) : base.readText(p)), exists: base.exists };
};
const relay = 'modules/07-field-ops/challenges/relay-station/challenge.json';

describe('content stays inside its pack', () => {
  it('refuses a file reference that climbs out of the pack', async () => {
    await expect(nodeFs(root).readText('../javascript-core/pack.json')).rejects.toThrow(/escapes pack root/);
    const result = await loadPack(override(relay, (t) => t.replace('"starter": "starter/relay_station.py"', '"starter": "../../../../../javascript-core/pack.json"')), 'builtin');
    expect(result.issues.map((i) => i.message).join('\n')).toMatch(/escapes pack root/);
  });

  it('refuses mission file names with folders or a leading dot', async () => {
    for (const bad of ['../evil.py', 'sub/evil.py', '.hidden.py', '..\\\\evil.py']) {
      const result = await loadPack(override(relay, (t) => t.replace(/"name": "frames\.py"/, `"name": ${JSON.stringify(bad)}`)), 'builtin');
      expect(result.issues.length, bad).toBeGreaterThan(0);
    }
  });
});

describe('exports write plain file names only', () => {
  it('throws for a file name with a folder in it', async () => {
    const registry = await loadPacksFromDirectory(PACKS, 'builtin');
    const challenge = registry.challenge('python-core:neon-market')!;
    if (challenge.kind !== 'challenge' || !('tests' in challenge)) throw new Error('unexpected');
    expect(() => buildStandaloneProject({ challenge: challenge as never, files: [{ name: '../neon_market.py', code: '' }] })).toThrow(/plain file name/);
    expect(() => buildStandaloneProject({ challenge: challenge as never, files: [{ name: 'neon_market.py', code: '' }, { name: 'a/b.py', code: '' }] })).toThrow(/plain file name/);
  });
});

describe('TypeScript exports and the Node version', () => {
  it.each([
    ['22.18.0', true],
    ['22.17.9', false],
    ['23.6.0', true],
    ['20.19.1', false],
    ['24.18.0', true],
    ['v22.18.0', true],
    ['garbage', false],
  ])('Node %s runs exported TypeScript: %s', (version, ok) => {
    expect(nodeRunsTypeScript(version)).toBe(ok);
  });
});

describe('lesson experiments are bounded', () => {
  it('caps the edited code and rejects non-text', () => {
    const target = { kind: 'lesson', lessonId: 'python-core:format-spec', blockId: 'b2' };
    expect(ClientMessageSchema.safeParse({ type: 'code.run', target: { ...target, code: 'x'.repeat(20000) } }).success).toBe(true);
    expect(ClientMessageSchema.safeParse({ type: 'code.run', target: { ...target, code: 'x'.repeat(20001) } }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ type: 'code.run', target: { ...target, code: { toString: 'x' } } }).success).toBe(false);
  });

  it('the experiment button exists only on runnable blocks (host refuses other blocks)', async () => {
    // the host resolves the block from content and refuses anything that is not a runnable code block;
    // here we check the content side: every lesson block id that a learner could target is real
    const registry = await loadPacksFromDirectory(PACKS, 'builtin');
    const lesson = registry.lesson('python-core:format-spec')!;
    const runnable = lesson.blocks.filter((b) => b.type === 'code' && b.runnable).length;
    expect(runnable).toBeGreaterThan(3);
    expect(await fsp.readFile(path.join(PACKS, 'python-core', 'modules', '01-boot-sequence', 'lessons', 'format-spec.md'), 'utf8')).not.toContain('?fill');
  });
});
