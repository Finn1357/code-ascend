/** A detected language runtime. Once found, the absolute executable is used for all runs. */
import type { LanguageId } from '../content/languages';

export interface RuntimeInfo {
  language: LanguageId;
  executable: string;
  version: string;
  /** what was probed, e.g. "py -3", "node", "VS Code built-in Node" */
  source: string;
  /** extra environment variables the runtime needs (e.g. ELECTRON_RUN_AS_NODE for VS Code's built-in Node) */
  env?: Record<string, string>;
}

export type DetectResult =
  | { ok: true; runtime: RuntimeInfo }
  | { ok: false; reason: 'not-found' | 'too-old' | 'configured-invalid'; message: string };
