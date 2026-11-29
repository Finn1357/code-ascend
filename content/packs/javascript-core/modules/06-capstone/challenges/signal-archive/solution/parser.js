// Milestone 1 — parsing. A log line looks like: "08:15 NAV 3 course corrected"
//   time (HH:MM, 00:00–23:59) · channel (upper-case letters) · level (0–9) · message (rest of the line)

const LINE = /^(\d{2}):(\d{2}) ([A-Z]+) (\d) (.+)$/;

/** One log line → { minute, channel, level, message }, or null when the line is malformed. */
export function parseLine(line) {
  const match = LINE.exec(line.trim());
  if (match === null) return null;
  const [, hh, mm, channel, level, message] = match;
  const hours = Number(hh);
  const minutes = Number(mm);
  if (hours > 23 || minutes > 59) return null;
  return { minute: hours * 60 + minutes, channel, level: Number(level), message: message.trim() };
}

/** A whole log → { records, errors } — blank lines are skipped, `errors` lists the 1-based numbers of bad lines. */
export function parseLog(text) {
  const records = [];
  const errors = [];
  text.split('\n').forEach((raw, index) => {
    if (raw.trim() === '') return;
    const record = parseLine(raw);
    if (record === null) errors.push(index + 1);
    else records.push(record);
  });
  return { records, errors };
}
