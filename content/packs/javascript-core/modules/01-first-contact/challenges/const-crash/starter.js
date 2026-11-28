// MISSION: CONST CRASH
// The relay counter crashes on the first live signal. Find out why and fix it.
//
// countActive(signals) returns how many signals have the status 'active'.
// Example: countActive([{ status: 'active' }, { status: 'idle' }]) → 1

function countActive(signals) {
  const count = 0;
  for (const signal of signals) {
    if (signal.status === 'active') {
      count += 1;
    }
  }
  return count;
}
