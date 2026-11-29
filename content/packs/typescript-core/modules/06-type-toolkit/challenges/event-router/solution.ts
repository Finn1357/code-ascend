type StationEvent =
  | { kind: 'dock'; ship: string }
  | { kind: 'cargo'; ship: string; tonnes: number }
  | { kind: 'alarm'; zone: string; level: 1 | 2 | 3 }
  | { kind: 'shutdown'; reason: string };

function assertNever(value: never): never {
  throw new Error(`unexpected event: ${JSON.stringify(value)}`);
}

/** One line per event — see the briefing for the exact texts. */
function describeEvent(event: StationEvent): string {
  switch (event.kind) {
    case 'dock':
      return `DOCK ${event.ship}`;
    case 'cargo':
      return `CARGO ${event.ship} ${event.tonnes} t`;
    case 'alarm':
      return `ALARM L${event.level} ${event.zone}`;
    case 'shutdown':
      return `SHUTDOWN: ${event.reason}`;
    default:
      return assertNever(event);
  }
}

/** Higher numbers first: shutdown 100, alarm 10 × level, cargo over 10 t 5 (else 2), dock 1. */
function priority(event: StationEvent): number {
  switch (event.kind) {
    case 'shutdown':
      return 100;
    case 'alarm':
      return 10 * event.level;
    case 'cargo':
      return event.tonnes > 10 ? 5 : 2;
    case 'dock':
      return 1;
    default:
      return assertNever(event);
  }
}

/** A new list ordered by priority, highest first; equal priorities keep their order. */
function triage(events: readonly StationEvent[]): StationEvent[] {
  return [...events].sort((a, b) => priority(b) - priority(a));
}
