// READONLY LEAK — the cargo tools changed the original manifest. Twice.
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
  for (let i = manifest.crates.length - 1; i >= 0; i--) {
    if (manifest.crates[i]!.weight > maxWeight) manifest.crates.splice(i, 1);
  }
  return manifest;
}

/** A new manifest with every weight converted from tonnes to kilograms. */
function toKilograms(manifest: Manifest): Manifest {
  for (const crate of manifest.crates) crate.weight = crate.weight * 1000;
  return manifest;
}
