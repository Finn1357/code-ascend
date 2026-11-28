interface Reading {
  sensor: string;
  value: number;
}

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  let sum = 0;
  for (const v of values) {
    sum += v;
  }
  return sum / values.length;
}

function bySensor(readings: Reading[], sensor: string): number[] {
  return readings.filter((r) => r.sensor === sensor).map((r) => r.value);
}
