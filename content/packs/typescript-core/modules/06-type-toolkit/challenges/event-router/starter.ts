type StationEvent =
  | { kind: 'dock'; ship: string }
  | { kind: 'cargo'; ship: string; tonnes: number }
  | { kind: 'alarm'; zone: string; level: 1 | 2 | 3 }
  | { kind: 'shutdown'; reason: string };

/** One line per event — see the briefing for the exact texts. */
function describeEvent(event: StationEvent): string {
  throw new Error('describeEvent is not implemented yet');
}

/** Higher numbers first: shutdown 100, alarm 10 × level, cargo over 10 t 5 (else 2), dock 1. */
function priority(event: StationEvent): number {
  throw new Error('priority is not implemented yet');
}

/** A new list ordered by priority, highest first; equal priorities keep their order. */
function triage(events: readonly StationEvent[]): StationEvent[] {
  throw new Error('triage is not implemented yet');
}
