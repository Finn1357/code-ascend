// MISSION: LOST THIS
// A beacon records pings as "NAME:signal". Three methods are broken — the tests show which.

class Beacon {
  constructor(name) {
    this.name = name;
    this.pings = [];
  }

  /** Records one ping and returns how many pings there are now. */
  record(signal) {
    this.pings.push(`${this.name}:${signal}`);
    return this.pings.length;
  }

  /** Records every signal and returns how many pings there are now. */
  recordAll(signals) {
    signals.forEach((signal) => this.record(signal));
    return this.pings.length;
  }

  /** Labels like "B2/x" for each signal — without recording them. */
  labels(signals) {
    return signals.map((signal) => `${this.name}/${signal}`);
  }

  /** The most recent ping, or null when there is none. */
  last() {
    return this.pings.length === 0 ? null : this.pings[this.pings.length - 1];
  }
}
