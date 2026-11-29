interface Shift {
  id: string;
  capacity?: number; // missing: the default of 8 slots; 0: the shift is closed
  jobs: string[];
}

function parseShift(json: string): Shift {
  return JSON.parse(json) as Shift;
}

function freeSlots(shift: Shift): number {
  const capacity = shift.capacity || 8;
  return Math.max(0, capacity - shift.jobs.length);
}

function summary(json: string): string {
  const shift = parseShift(json);
  const free = freeSlots(shift);
  return `${shift.id}: ${free > 0 ? `${free} free` : 'full'}`;
}

console.log(summary('{"id":"A","capacity":3,"jobs":["x"]}'));
console.log(summary('{"id":"B","jobs":["x","y"]}'));
console.log(summary('{"id":"C","capacity":0,"jobs":[]}'));
console.log(summary('{"id":"D","capacity":2}'));
