// MISSION: ANY PURGE
// This module works — every test passes — but `any` switched the type checker off.
// Replace every `any` with a precise type. The behaviour must stay exactly the same.

interface Reading {
  sensor: string;
  value: number;
}

function average(values: any): any {
  if (values.length === 0) {
    return 0;
  }
  let sum = 0;
  for (const v of values) {
    sum += v;
  }
  return sum / values.length;
}

function bySensor(readings: any, sensor: any): any {
  return readings.filter((r: any) => r.sensor === sensor).map((r: any) => r.value);
}
