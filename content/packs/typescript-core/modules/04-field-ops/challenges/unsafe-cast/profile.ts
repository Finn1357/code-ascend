interface Pilot {
  name: string;
  email?: string;
  roles: string[];
}

function displayName(pilot: Pilot): string {
  return pilot.name.trim() || 'anonymous';
}

function contactLine(pilot: Pilot): string {
  return pilot.email!.toLowerCase();
}

function isAdmin(pilot: any): boolean {
  return pilot.role.includes('admin');
}

function parsePilot(json: string): Pilot {
  return JSON.parse(json) as Pilot;
}
