// MISSION: THE KERNEL DAEMON  (boss)
// The kernel's log daemon is corrupted. Restore it stage by stage.
// Log lines look like:  "WARN|reactor|temp high"   (LEVEL|UNIT|MESSAGE)
// The message itself may contain more "|" characters.

class KernelError extends Error {
  constructor(message) {
    super(message);
    this.name = 'KernelError';
  }
}

const LEVELS = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3, FATAL: 4 };

// ------------------------------------------------------------------ STAGE 1: STABILIZE (3 planted bugs)

/**
 * parseLine("WARN|reactor|temp high") → { level: 'WARN', unit: 'reactor', message: 'temp high' }
 * - level is upper case; level, unit and message are trimmed
 * - the message keeps any further "|" characters
 * - a line with fewer than three fields throws a KernelError
 */
function parseLine(line) {
  const [level, unit, message] = line.split('|');
  return { level: level.toUpperCase(), unit, message };
}

/** severity('WARN') → 2. Unknown levels → -1. */
function severity(level) {
  return LEVELS[level] || -1;
}

/** Returns a NEW array sorted by `time`, newest (largest) first. Must not modify `entries`. */
function latestFirst(entries) {
  return entries.sort((a, b) => b.time - a.time);
}

// ------------------------------------------------------------------ STAGE 2: REBUILD (wiped)

/** countByUnit(entries) → { reactor: 2, coolant: 1 } */
function countByUnit(entries) {
  // TODO: rebuild
}

/**
 * alerts(entries, minLevel) → ['[ERROR] reactor: core breach', '[WARN] coolant: low']
 * Every entry with a known level whose severity is at least severity(minLevel),
 * formatted as "[LEVEL] unit: message", in the original order.
 */
function alerts(entries, minLevel) {
  // TODO: rebuild
}

// ------------------------------------------------------------------ STAGE 3: PURGE (do not change — make it pass)

/**
 * diagnose(lines) → { total, rejected, worst, units }
 * Parses every line, skips malformed ones (KernelError) and reports the worst known level.
 */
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
