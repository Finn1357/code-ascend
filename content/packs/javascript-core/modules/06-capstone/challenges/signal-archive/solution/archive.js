// SIGNAL ARCHIVE — main module. Milestone 4 — the report.
import { parseLine, parseLog } from './parser.js';
import { summarize } from './stats.js';
import { detectAlerts } from './alerts.js';

const pad = (n) => String(n).padStart(2, '0');

/** "08:15" for minute 495. */
export function clock(minute) {
  return `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
}

/** Raw log text → { summary, alerts, errors }. */
export function analyze(text, rules) {
  const { records, errors } = parseLog(text);
  return { summary: summarize(records), alerts: detectAlerts(records, rules), errors };
}

/** The report as plain text, one line per fact. */
export function formatReport(report) {
  const lines = [`RECORDS ${report.summary.count} · ERRORS ${report.errors.length}`, `BUSIEST ${report.summary.busiest ?? '-'}`];
  if (report.alerts.length === 0) lines.push('NO ALERTS');
  for (const a of report.alerts) lines.push(`${clock(a.minute)} ${a.channel} ${a.kind.toUpperCase()} ${a.detail}`);
  return lines.join('\n');
}

// The building blocks are part of the public API too.
export { parseLine, parseLog, summarize, detectAlerts };
