// Milestone 2 — aggregation.

/**
 * { count, channels: { NAV: { count, maxLevel } }, busiest }
 * `busiest` is the channel with the most records (alphabetically first on a tie), or null.
 */
export function summarize(records) {
  const channels = {};
  for (const r of records) {
    const entry = channels[r.channel] ?? { count: 0, maxLevel: 0 };
    entry.count += 1;
    entry.maxLevel = Math.max(entry.maxLevel, r.level);
    channels[r.channel] = entry;
  }
  const busiest =
    Object.keys(channels)
      .sort()
      .reduce((best, name) => (best === null || channels[name].count > channels[best].count ? name : best), null) ?? null;
  return { count: records.length, channels, busiest };
}
