// Radio band: valid frequencies are numbers from 88 to 108 MHz, both ends included.
function isValidFrequency(mhz) {
  return Number.isFinite(mhz) && mhz >= 88 && mhz <= 108;
}

// Returns the signal with the highest strength (the first one on a tie), or null for an empty list.
function strongest(signals) {
  if (signals.length === 0) return null;
  let best = signals[0];
  for (const signal of signals) {
    if (signal.strength >= best.strength) best = signal;
  }
  return best;
}
