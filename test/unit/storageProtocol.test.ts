import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SAVE_VERSION, SaveVersionError, createEmptySave, migrateSave } from '../../src/core/storage/saveData';
import { FileStore } from '../../src/core/storage/store';
import { ClientMessageSchema, isAllowedExternalUrl } from '../../src/shared/protocol';
import { tempDir } from '../helpers/python';

const dirs: string[] = [];
afterEach(async () => {
  for (const d of dirs.splice(0)) await fsp.rm(d, { recursive: true, force: true });
});

describe('save data', () => {
  it('fills defaults and accepts legacy saves without a version', () => {
    const data = migrateSave({ profile: null });
    expect(data.schemaVersion).toBe(SAVE_VERSION);
    expect(data.preferences.theme).toBe('void');
    expect(data.preferences.sound).toBe(false);
  });

  it('refuses saves from a newer version', () => {
    expect(() => migrateSave({ schemaVersion: SAVE_VERSION + 1 })).toThrow(SaveVersionError);
  });

  it('round-trips through the file store and keeps a backup', async () => {
    const dir = await tempDir('store');
    dirs.push(dir);
    const store = new FileStore(dir);
    expect((await store.load()).data).toEqual(createEmptySave());
    const data = createEmptySave();
    data.easterEggs.push('logo');
    await store.save(data);
    data.easterEggs.push('konami');
    await store.save(data);
    expect((await store.load()).data.easterEggs).toEqual(['logo', 'konami']);
    expect(JSON.parse(await fsp.readFile(path.join(dir, 'save.backup.json'), 'utf8')).easterEggs).toEqual(['logo']);
  });

  it('moves an unreadable save aside instead of crashing', async () => {
    const dir = await tempDir('store');
    dirs.push(dir);
    await fsp.writeFile(path.join(dir, 'save.json'), '{ not json', 'utf8');
    const outcome = await new FileStore(dir).load();
    expect(outcome.recoveredFrom).toBeDefined();
    expect(outcome.data).toEqual(createEmptySave());
    expect(await fsp.readFile(outcome.recoveredFrom!, 'utf8')).toBe('{ not json');
  });
});

describe('webview protocol', () => {
  it('accepts valid messages', () => {
    expect(ClientMessageSchema.safeParse({ type: 'challenge.runTests', challengeId: 'python-core:x' }).success).toBe(true);
    expect(ClientMessageSchema.safeParse({ type: 'prefs.update', patch: { theme: 'void', sound: true } }).success).toBe(true);
    expect(ClientMessageSchema.safeParse({ type: 'code.run', target: { kind: 'lesson', lessonId: 'python-core:x', blockId: 'b2', code: 'print(1)' } }).success).toBe(true);
  });

  it.each([
    [{ type: 'unknown' }],
    [{ type: 'challenge.runTests' }],
    [{ type: 'prefs.update', patch: { theme: 'void', isAdmin: true } }],
    [{ type: 'onboarding.complete', input: { callsign: '' } }],
    [{ type: 'lesson.check', lessonId: 'a', checkId: 'b', answer: ['x'] }],
    // lesson experiments: edited code must be text and is capped at 20 000 characters
    [{ type: 'code.run', target: { kind: 'lesson', lessonId: 'a', blockId: 'b', code: 'x'.repeat(20001) } }],
    [{ type: 'code.run', target: { kind: 'lesson', lessonId: 'a', blockId: 'b', code: 1 } }],
    ['not even an object'],
  ])('rejects %j', (msg) => {
    expect(ClientMessageSchema.safeParse(msg).success).toBe(false);
  });

  it('only opens allow-listed https links', () => {
    expect(isAllowedExternalUrl('https://www.python.org/downloads/')).toBe(true);
    expect(isAllowedExternalUrl('http://www.python.org/')).toBe(false);
    expect(isAllowedExternalUrl('https://evil.example/python.org')).toBe(false);
    expect(isAllowedExternalUrl('javascript:alert(1)')).toBe(false);
  });
});
