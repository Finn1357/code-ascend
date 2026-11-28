type Role = 'operator' | 'engineer' | 'admin';

interface Badge {
  id: string;
  role: Role;
  clearance: number;
  expires?: string;
}

function isRole(value: unknown): value is Role {
  return value === 'operator' || value === 'engineer' || value === 'admin';
}

function clearanceLabel(badge: Badge): string {
  return `L${badge.clearance} ${badge.role.toUpperCase()}`;
}

function daysLeft(badge: Badge, today: string): number | null {
  if (badge.expires === undefined) {
    return null;
  }
  const ms = Date.parse(badge.expires) - Date.parse(today);
  return Math.round(ms / 86_400_000);
}

function parseBadge(input: unknown): Badge | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return null;
  }
  const { id, role, clearance, expires } = input as Record<string, unknown>;
  if (typeof id !== 'string' || id.trim() === '') {
    return null;
  }
  if (!isRole(role)) {
    return null;
  }
  if (typeof clearance !== 'number' || !Number.isInteger(clearance) || clearance < 1 || clearance > 5) {
    return null;
  }
  if (expires !== undefined && typeof expires !== 'string') {
    return null;
  }
  return expires === undefined ? { id, role, clearance } : { id, role, clearance, expires };
}

function highestClearance<T extends { clearance: number }>(items: T[]): T | undefined {
  let best: T | undefined;
  for (const item of items) {
    if (best === undefined || item.clearance > best.clearance) {
      best = item;
    }
  }
  return best;
}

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
