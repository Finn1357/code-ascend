// MISSION: THE TYPE WARDEN  (boss)
// The Warden validates badges at the core gate. Badges arrive as untrusted data (unknown).
// Restore it stage by stage. Solved = all tests pass AND the strict type check is clean.

type Role = 'operator' | 'engineer' | 'admin';

interface Badge {
  id: string;
  role: Role;
  clearance: number;
  expires?: string;
}

// ------------------------------------------------------------------ STAGE 1: STABILIZE (3 planted bugs)

/** isRole(value) → true only for exactly 'operator', 'engineer' or 'admin' */
function isRole(value: unknown): value is Role {
  return value === 'operator' || value === 'engineer' || value === 'Admin';
}

/** clearanceLabel({ id: 'B1', role: 'engineer', clearance: 3 }) → 'L3 ENGINEER' */
function clearanceLabel(badge: Badge): string {
  return `L${badge.clearance} ${badge.role.toUppercase()}`;
}

/**
 * daysLeft(badge, '2026-12-01') → whole days until badge.expires (both 'YYYY-MM-DD'),
 * or null when the badge never expires (no `expires`).
 */
function daysLeft(badge: Badge, today: string): number | null {
  const ms = Date.parse(badge.expires) - Date.parse(today);
  return Math.round(ms / 86_400_000);
}

// ------------------------------------------------------------------ STAGE 2: REBUILD (wiped)

/**
 * parseBadge(input) → a NEW Badge with only id, role, clearance (and expires, if present), or null.
 * Valid only if: input is a plain object (not null, not an array), id is a non-empty string,
 * role passes isRole, clearance is a whole number from 1 to 5, and expires is missing or a string.
 */
function parseBadge(input: unknown): Badge | null {
  // TODO: rebuild
  return null;
}

/** highestClearance(items) → the FIRST item with the highest clearance, or undefined for an empty list */
function highestClearance<T extends { clearance: number }>(items: T[]): T | undefined {
  // TODO: rebuild
  return undefined;
}

// ------------------------------------------------------------------ STAGE 3: PURGE (do not change — make it pass)

/** admit(inputs, minClearance) → labels of all valid badges with clearance >= minClearance, highest first */
function admit(inputs: unknown[], minClearance: number): string[] {
  const badges: Badge[] = [];
  for (const input of inputs) {
    const badge = parseBadge(input);
    if (badge !== null && badge.clearance >= minClearance) {
      badges.push(badge);
    }
  }
  return badges.sort((a, b) => b.clearance - a.clearance).map(clearanceLabel);
}
