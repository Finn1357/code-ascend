# ADR 0003 — Idempotent XP ledger

**Context.** XP must not be farmable, must be auditable, and balancing should be changeable without corrupting saves.

**Decision.** XP is a list of `{ key, amount, reason, at }` entries. `grant()` ignores existing keys (`solve:<id>`, `solo:<id>`, `bonus:<id>:<bonus>`, `review:<date>` …). Total XP, level, rank, skill points and skill-node states are **derived** on read.

**Consequences.**
- Re-running solved missions, re-answering quizzes or clicking around cannot generate XP.
- The ledger is a transparent history, exported with the save file.
- Changing the level curve later re-levels everyone consistently; changing amounts for already-granted keys requires a migration (accepted trade-off).
