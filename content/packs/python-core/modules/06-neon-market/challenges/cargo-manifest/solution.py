# CARGO MANIFEST — model the cargo with dataclasses.
from dataclasses import dataclass, field
from typing import Optional


@dataclass(frozen=True)
class Crate:
    id: str
    weight: float
    fragile: bool = False


@dataclass
class Manifest:
    ship: str
    crates: list[Crate] = field(default_factory=list)

    def add(self, crate: Crate) -> None:
        """Add a crate; an id that is already on board raises ValueError."""
        if any(c.id == crate.id for c in self.crates):
            raise ValueError(f"crate {crate.id} is already on board")
        self.crates.append(crate)

    def total_weight(self) -> float:
        """Sum of all weights, rounded to 2 decimals."""
        return round(sum(c.weight for c in self.crates), 2)

    def heaviest(self) -> Optional[Crate]:
        """The heaviest crate (the first one on a tie), or None when empty."""
        best = None
        for crate in self.crates:
            if best is None or crate.weight > best.weight:
                best = crate
        return best

    def split_fragile(self) -> tuple[list[str], list[str]]:
        """(ids of fragile crates, ids of the others), both in loading order."""
        fragile = [c.id for c in self.crates if c.fragile]
        sturdy = [c.id for c in self.crates if not c.fragile]
        return fragile, sturdy
