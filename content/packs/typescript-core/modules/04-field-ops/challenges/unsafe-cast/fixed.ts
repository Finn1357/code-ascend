interface Pilot {
  name: string;
  email?: string;
  roles: string[];
}

function displayName(pilot: Pilot): string {
  return pilot.name.trim() || 'anonymous';
}

function contactLine(pilot: Pilot): string {
  return pilot.email?.toLowerCase() ?? 'no email';
}

function isAdmin(pilot: Pilot): boolean {
  return pilot.roles.includes('admin');
}

function isPilot(value: unknown): value is Pilot {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.name === 'string' &&
    (v.email === undefined || typeof v.email === 'string') &&
    Array.isArray(v.roles) &&
    v.roles.every((r) => typeof r === 'string')
  );
}

function parsePilot(json: string): Pilot {
  const data: unknown = JSON.parse(json);
  if (!isPilot(data)) throw new TypeError('not a valid pilot record');
  return data;
}
