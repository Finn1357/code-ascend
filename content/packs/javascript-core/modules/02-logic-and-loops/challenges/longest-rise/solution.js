function longestRise(readings) {
  if (readings.length === 0) {
    return 0;
  }
  let best = 1;
  let current = 1;
  for (let i = 1; i < readings.length; i++) {
    if (readings[i] > readings[i - 1]) {
      current++;
    } else {
      current = 1;
    }
    if (current > best) {
      best = current;
    }
  }
  return best;
}
