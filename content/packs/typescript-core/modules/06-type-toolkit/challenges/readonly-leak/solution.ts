// READONLY LEAK — repaired: both functions build new data.
interface Crate {
  readonly id: string;
  weight: number;
}
interface Manifest {
  readonly ship: string;
  readonly crates: readonly Crate[];
}

/** A new manifest without the crates heavier than maxWeight (tonnes). */
function dropHeavy(manifest: Manifest, maxWeight: number): Manifest {
  return { ...manifest, crates: manifest.crates.filter((crate) => crate.weight <= maxWeight) };
}

/** A new manifest with every weight converted from tonnes to kilograms. */
function toKilograms(manifest: Manifest): Manifest {
  return { ...manifest, crates: manifest.crates.map((crate) => ({ ...crate, weight: crate.weight * 1000 })) };
}
