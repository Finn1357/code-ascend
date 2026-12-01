/**
 * Supported learning languages. Zod-free so the webview and the shared protocol can import it.
 * Adding a language means: an entry here, a runtime + executor in core/execution, a harness in
 * runtime/<lang>, and quality-rule support (see QUALITY_RULES_BY_LANGUAGE in schema.ts).
 */
export const LANGUAGES = ['python', 'javascript', 'typescript', 'java'] as const;
export type LanguageId = (typeof LANGUAGES)[number];

export interface LanguageInfo {
  title: string;
  /** file extension for mission, sandbox and scratch files */
  extension: string;
  /** Markdown fence names that count as this language in lessons */
  fences: string[];
  /** command shown in exported project READMEs */
  runCommand: string;
  /** prompt prefix used when showing REPL-style examples */
  replPrompt: string;
}

export const LANGUAGE_INFO: Record<LanguageId, LanguageInfo> = {
  python: { title: 'Python', extension: '.py', fences: ['python', 'py'], runCommand: 'python', replPrompt: '>>> ' },
  javascript: { title: 'JavaScript', extension: '.js', fences: ['javascript', 'js'], runCommand: 'node', replPrompt: '> ' },
  // Node ≥ 22.18 runs erasable TypeScript directly; missions use erasable syntax only (ADR 0008).
  typescript: { title: 'TypeScript', extension: '.ts', fences: ['typescript', 'ts'], runCommand: 'node', replPrompt: '> ' },
  // Phase 4 (ADR 0014): a JDK ≥ 17 compiles and runs missions through the Java harness.
  java: { title: 'Java', extension: '.java', fences: ['java'], runCommand: 'java', replPrompt: 'jshell> ' },
};

/** Which runtime executes a language (TypeScript runs on Node after type erasure). */
export const RUNTIME_OF: Record<LanguageId, 'python' | 'node' | 'java'> = { python: 'python', javascript: 'node', typescript: 'node', java: 'java' };

/** `signal-formatter` → `SignalFormatter`: the class name of a Java mission (it must match its file name). */
export function javaClassName(localId: string): string {
  return localId
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/** File name of a mission's main file: Python needs importable names (underscores), Java a class name, JS/TS keep kebab-case. */
export function missionFileName(localId: string, language: LanguageId): string {
  if (language === 'java') return `${javaClassName(localId)}.java`;
  return `${language === 'python' ? localId.replace(/-/g, '_') : localId}${LANGUAGE_INFO[language].extension}`;
}

export function isLanguage(value: string): value is LanguageId {
  return (LANGUAGES as readonly string[]).includes(value);
}

/** Maps a lesson fence name (```js) to a language, if it is one we can execute. */
export function languageForFence(fence: string): LanguageId | undefined {
  const lower = fence.toLowerCase();
  return LANGUAGES.find((l) => LANGUAGE_INFO[l].fences.includes(lower));
}
