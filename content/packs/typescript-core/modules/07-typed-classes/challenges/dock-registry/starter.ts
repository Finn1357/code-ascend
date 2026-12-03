// DOCK REGISTRY — write the class. The interface and the method signatures are given.
interface Ship {
  readonly id: string;
  tonnage: number;
}

class DockRegistry {
  // TODO: a #private Map from ship id to ship, and a readonly capacity

  constructor(capacity: number) {
    // TODO
  }

  /** Docks the ship. false when the dock is full or a ship with that id is already docked. */
  dock(ship: Ship): boolean {
    return false;
  }

  /** Removes the ship with that id and returns it — undefined when it is not docked. */
  undock(id: string): Ship | undefined {
    return undefined;
  }

  /** How many ships are docked. */
  get count(): number {
    return 0;
  }

  /** The docked ship with the largest tonnage (the first docked wins a tie), or null. */
  heaviest(): Ship | null {
    return null;
  }
}
