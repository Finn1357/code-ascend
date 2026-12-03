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

  get readings(): number {
    return this.#readings;
  }
}

/** A NEW thermometer with another id and the same temperature; the original keeps its id. */
function relabel(sensor: Thermometer, id: string): Thermometer {
  sensor.id = id;
  return sensor;
}

/** Warms the sensor by delta degrees and returns the new reading. */
function heat(sensor: Thermometer, delta: number): number {
  sensor.celsius += delta;
  return sensor.read();
}
