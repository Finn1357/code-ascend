// MISSING CASE — repaired.
type Alert =
  | { kind: 'fire'; deck: number }
  | { kind: 'breach'; deck: number; sealed: boolean }
  | { kind: 'medical'; patient: string; critical: boolean }
  | { kind: 'quarantine'; deck: number; days: number };

function assertNever(value: never): never {
  throw new Error(`unhandled alert: ${JSON.stringify(value)}`);
}

/** The text on the alert badge. */
function badge(alert: Alert): string {
  switch (alert.kind) {
    case 'fire':
      return `FIRE · DECK ${alert.deck}`;
    case 'breach':
      return `BREACH · DECK ${alert.deck}${alert.sealed ? ' (sealed)' : ''}`;
    case 'medical':
      return `MEDICAL · ${alert.patient}`;
    case 'quarantine':
      return `QUARANTINE · DECK ${alert.deck} · ${alert.days} days`;
    default:
      return assertNever(alert);
  }
}

/** Critical alerts wake the captain: fire, an unsealed breach, a critical patient, any quarantine. */
function wakesCaptain(alert: Alert): boolean {
  switch (alert.kind) {
    case 'fire':
      return true;
    case 'breach':
      return !alert.sealed;
    case 'medical':
      return alert.critical;
    case 'quarantine':
      return true;
    default:
      return assertNever(alert);
  }
}
