// Milestone 3 — alert rules.

/**
 * rules: { maxLevel, silenceMinutes }
 *  - "level":   a record above maxLevel              → detail "level 8"
 *  - "silence": a channel quiet for more than silenceMinutes between two of its records
 *               → reported at the later record, detail "silent for 45 min"
 * Alerts are sorted by minute, then channel, then kind.
 */
export function detectAlerts(records, rules) {
  throw new Error('detectAlerts is not implemented yet');
}
