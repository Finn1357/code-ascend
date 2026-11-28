class KernelError extends Error {
  constructor(message) {
    super(message);
    this.name = 'KernelError';
  }
}

const LEVELS = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3, FATAL: 4 };

function parseLine(line) {
  const parts = line.split('|');
  if (parts.length < 3) {
    throw new KernelError(`malformed line: ${line}`);
  }
  const [level, unit, ...rest] = parts;
  return { level: level.trim().toUpperCase(), unit: unit.trim(), message: rest.join('|').trim() };
}

function severity(level) {
  return Object.hasOwn(LEVELS, level) ? LEVELS[level] : -1;
}

function latestFirst(entries) {
  return [...entries].sort((a, b) => b.time - a.time);
}

function countByUnit(entries) {
  const counts = {};
  for (const entry of entries) {
    counts[entry.unit] = (counts[entry.unit] ?? 0) + 1;
  }
  return counts;
}

function alerts(entries, minLevel) {
  const min = severity(minLevel);
  return entries
    .filter((entry) => severity(entry.level) >= 0 && severity(entry.level) >= min)
    .map((entry) => `[${entry.level}] ${entry.unit}: ${entry.message}`);
}

function diagnose(lines) {
  const entries = [];
  let rejected = 0;
  for (const line of lines) {
    try {
      entries.push(parseLine(line));
    } catch (err) {
      if (!(err instanceof KernelError)) {
        throw err;
      }
      rejected++;
    }
  }
  let worst = null;
  for (const entry of entries) {
    if (severity(entry.level) >= 0 && (worst === null || severity(entry.level) > severity(worst))) {
      worst = entry.level;
    }
  }
  return { total: entries.length, rejected, worst, units: countByUnit(entries) };
}
