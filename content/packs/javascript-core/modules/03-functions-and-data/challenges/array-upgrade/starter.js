// MISSION: ARRAY UPGRADE
// These two functions work — but they are written like it is 2009.
// Rewrite them with array methods (filter, map, reduce). No for / while loops allowed.
//
//   strongSignals(readings, min) → every reading >= min, formatted as "<n>dB", in order
//   totalPower(readings)        → the sum of all readings (0 for an empty array)

function strongSignals(readings, min) {
  const result = [];
  for (let i = 0; i < readings.length; i++) {
    if (readings[i] >= min) {
      result.push(readings[i] + 'dB');
    }
  }
  return result;
}

function totalPower(readings) {
  let total = 0;
  for (const r of readings) {
    total += r;
  }
  return total;
}
