// Milestone 3 — alert rules.

/**
 * rules: { maxLevel, silenceMinutes }
 *  - "level":   a record above maxLevel              → detail "level 8"
 *  - "silence": a channel quiet for more than silenceMinutes between two of its records
 *               → reported at the later record, detail "silent for 45 min"
 * Alerts are sorted by minute, then channel, then kind.
 */
export function detectAlerts(records, rules) {
  const alerts = [];
  const lastSeen = {};
  const ordered = [...records].sort((a, b) => a.minute - b.minute);
  for (const r of ordered) {
    if (r.level > rules.maxLevel) {
      alerts.push({ minute: r.minute, channel: r.channel, kind: 'level', detail: `level ${r.level}` });
    }
    const previous = lastSeen[r.channel];
    if (previous !== undefined && r.minute - previous > rules.silenceMinutes) {
      alerts.push({ minute: r.minute, channel: r.channel, kind: 'silence', detail: `silent for ${r.minute - previous} min` });
    }
    lastSeen[r.channel] = r.minute;
  }
  return alerts.sort((a, b) => a.minute - b.minute || a.channel.localeCompare(b.channel) || a.kind.localeCompare(b.kind));
}
