// DOCK REGISTRY — write the class. The interface and the method signatures are given.
interface Ship {
  readonly id: string;
  tonnage: number;
}

class DockRegistry {
  #docked = new Map<string, Ship>();
  readonly capacity: number;

  constructor(capacity: number) {
    this.capacity = capacity;
  }

  /** Docks the ship. false when the dock is full or a ship with that id is already docked. */
  dock(ship: Ship): boolean {
    if (this.#docked.size >= this.capacity || this.#docked.has(ship.id)) return false;
    this.#docked.set(ship.id, ship);
    return true;
  }

  /** Removes the ship with that id and returns it — undefined when it is not docked. */
  undock(id: string): Ship | undefined {
    const ship = this.#docked.get(id);
    this.#docked.delete(id);
    return ship;
  }

  /** How many ships are docked. */
  get count(): number {
    return this.#docked.size;
  }

  /** The docked ship with the largest tonnage (the first docked wins a tie), or null. */
  heaviest(): Ship | null {
    let best: Ship | null = null;
    for (const ship of this.#docked.values()) {
      if (best === null || ship.tonnage > best.tonnage) best = ship;
    }
    return best;
  }
}
