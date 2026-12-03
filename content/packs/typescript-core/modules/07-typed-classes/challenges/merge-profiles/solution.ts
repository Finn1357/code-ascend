// MERGE PROFILES — combine types with &. The types are given; write the four functions.
interface Identity {
  id: string;
  name: string;
}
interface Clearance {
  level: number;
  zones: string[];
}
type Operator = Identity & Clearance;

/** One Operator object from an identity and a clearance. */
function combine(identity: Identity, clearance: Clearance): Operator {
  return { ...identity, ...clearance };
}

/** A copy with level + 1 and `zone` added to the zones (no duplicates). Everything else stays — the input is not changed. */
function promote<T extends Clearance>(person: T, zone: string): T {
  const zones = person.zones.includes(zone) ? [...person.zones] : [...person.zones, zone];
  return { ...person, level: person.level + 1, zones };
}

/** A copy of value with an extra `tag` property. */
function tagged<T extends object>(value: T, tag: string): T & { tag: string } {
  return { ...value, tag };
}

/** true when the operator has at least minLevel AND the zone in their zones. */
function canEnter(person: Operator, zone: string, minLevel: number): boolean {
  return person.level >= minLevel && person.zones.includes(zone);
}
