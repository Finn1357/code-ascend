// Milestone 1 — parsing. A log line looks like: "08:15 NAV 3 course corrected"
//   time (HH:MM, 00:00–23:59) · channel (upper-case letters) · level (0–9) · message (rest of the line)

/** One log line → { minute, channel, level, message }, or null when the line is malformed. */
export function parseLine(line) {
  throw new Error('parseLine is not implemented yet');
}

/** A whole log → { records, errors } — blank lines are skipped, `errors` lists the 1-based numbers of bad lines. */
export function parseLog(text) {
  throw new Error('parseLog is not implemented yet');
}
