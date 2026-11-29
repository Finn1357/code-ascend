/**
 * Persistence for SaveData. The file store writes atomically (temp + rename) and keeps one backup.
 */
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { replaceFile } from './replaceFile';
import { createEmptySave, migrateSave, type SaveData } from './saveData';

export interface SaveStore {
  load(): Promise<LoadOutcome>;
  save(data: SaveData): Promise<void>;
  clear(): Promise<void>;
}

export interface LoadOutcome {
  data: SaveData;
  /** set when an unreadable save was moved aside */
  recoveredFrom?: string;
  error?: string;
}

export class MemoryStore implements SaveStore {
  constructor(private data: SaveData = createEmptySave()) {}
  async load(): Promise<LoadOutcome> {
    return { data: structuredClone(this.data) };
  }
  async save(data: SaveData): Promise<void> {
    this.data = structuredClone(data);
  }
  async clear(): Promise<void> {
    this.data = createEmptySave();
  }
}

export class FileStore implements SaveStore {
  private queue: Promise<void> = Promise.resolve();
  readonly file: string;
  readonly backup: string;

  constructor(readonly directory: string) {
    this.file = path.join(directory, 'save.json');
    this.backup = path.join(directory, 'save.backup.json');
  }

  async load(): Promise<LoadOutcome> {
    let text: string;
    try {
      text = await fsp.readFile(this.file, 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { data: createEmptySave() };
      throw err;
    }
    try {
      return { data: migrateSave(JSON.parse(text)) };
    } catch (err) {
      const aside = path.join(this.directory, `save.unreadable-${Date.now()}.json`);
      await fsp.rename(this.file, aside).catch(() => undefined);
      return { data: createEmptySave(), recoveredFrom: aside, error: (err as Error).message };
    }
  }

  save(data: SaveData): Promise<void> {
    const job = this.queue.then(() => this.write(data));
    this.queue = job.catch(() => undefined);
    return job;
  }

  private async write(data: SaveData): Promise<void> {
    await fsp.mkdir(this.directory, { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    await fsp.writeFile(tmp, JSON.stringify(data, null, 1), 'utf8');
    await fsp.copyFile(this.file, this.backup).catch(() => undefined);
    await replaceFile(tmp, this.file);
  }

  async clear(): Promise<void> {
    await this.queue;
    await fsp.rm(this.file, { force: true });
    await fsp.rm(this.backup, { force: true });
  }
}
