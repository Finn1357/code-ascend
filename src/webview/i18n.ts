/**
 * UI string catalogue (en, de). Course content is English in Phase 1 (see ROADMAP.md).
 * `t()` falls back to English, then to the key itself.
 */
import { useStore } from './store';

import { de, en, type Dict } from './strings';

export { de, en };

const DICTS: Record<string, Dict> = { en, de };

export function translate(lang: string, key: string, params?: Record<string, string | number>): string {
  let text = DICTS[lang]?.[key] ?? en[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

export function useT(): { t: (key: string, params?: Record<string, string | number>) => string; lang: string } {
  const lang = useStore((s) => s.app?.preferences.uiLanguage ?? 'en');
  return { t: (key, params) => translate(lang, key, params), lang };
}

export function formatRelative(iso: string, lang: string): string {
  const diffDays = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
  if (diffDays <= 0) return translate(lang, 'time.today');
  return new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(diffDays, 'day');
}

export function formatDate(iso: string, lang: string): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(iso));
}

/** Stopwatch format for Speed Runs: "m:ss.t" (or "h:mm:ss"); tenths can be dropped for reduced motion. */
export function formatClock(ms: number, tenths = true): string {
  const safe = Math.max(0, ms);
  const totalSeconds = Math.floor(safe / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const ss = String(s).padStart(2, '0');
  if (h) return `${h}:${String(m).padStart(2, '0')}:${ss}`;
  return tenths ? `${m}:${ss}.${Math.floor((safe % 1000) / 100)}` : `${m}:${ss}`;
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.round(ms / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}
