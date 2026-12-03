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
  throw new Error('combine is not implemented yet');
}

/** A copy with level + 1 and `zone` added to the zones (no duplicates). Everything else stays — the input is not changed. */
function promote<T extends Clearance>(person: T, zone: string): T {
  throw new Error('promote is not implemented yet');
}

/** A copy of value with an extra `tag` property. */
function tagged<T extends object>(value: T, tag: string): T & { tag: string } {
  throw new Error('tagged is not implemented yet');
}

/** true when the operator has at least minLevel AND the zone in their zones. */
function canEnter(person: Operator, zone: string, minLevel: number): boolean {
  throw new Error('canEnter is not implemented yet');
}
