// SIGNAL ARCHIVE — main module. Milestone 4 — the report.
// The architecture is fixed: parser.js → stats.js / alerts.js → this file. The implementation is yours.
import { parseLine, parseLog } from './parser.js';
import { summarize } from './stats.js';
import { detectAlerts } from './alerts.js';

/** "08:15" for minute 495. */
export function clock(minute) {
  throw new Error('clock is not implemented yet');
}

/** Raw log text → { summary, alerts, errors }. */
export function analyze(text, rules) {
  throw new Error('analyze is not implemented yet');
}

/** The report as plain text, one line per fact. */
export function formatReport(report) {
  throw new Error('formatReport is not implemented yet');
}

// The building blocks are part of the public API too.
export { parseLine, parseLog, summarize, detectAlerts };
