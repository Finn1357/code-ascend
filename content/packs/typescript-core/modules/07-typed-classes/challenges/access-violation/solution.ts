// ACCESS VIOLATION — the checker refuses this file three times. Fix the design, not the checker.
interface Sensor {
  readonly id: string;
  read(): number;
  reset(): void;
}

class Thermometer implements Sensor {
  readonly id: string;
  private celsius: number;
  #readings = 0;

  constructor(id: string, celsius: number) {
    this.id = id;
    this.celsius = celsius;
  }

  read(): number {
    this.#readings++;
    return this.celsius;
  }

  reset(): void {
    this.#readings = 0;
  }

  /** Warms the sensor by delta degrees and returns the new reading. */
  warm(delta: number): number {
    this.celsius += delta;
    return this.read();
  }

  get readings(): number {
    return this.#readings;
  }
}

/** A NEW thermometer with another id and the same temperature; the original keeps its id. */
function relabel(sensor: Thermometer, id: string): Thermometer {
  return new Thermometer(id, sensor.read());
}

/** Warms the sensor by delta degrees and returns the new reading. */
function heat(sensor: Thermometer, delta: number): number {
  return sensor.warm(delta);
}
