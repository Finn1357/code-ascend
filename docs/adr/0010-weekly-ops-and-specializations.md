# ADR 0010 — Weekly Ops and specialisations

Status: Accepted · 2026-11-29 · Milestone 2.4

## Context

Milestone 2.4 asks for weekly missions and a specialisation choice in the skill tree. The project's ethics rule out the usual mechanics of weekly content: no FOMO, no streak pressure, no punishment for skipping a week. XP must stay idempotent and attributable; competence stays separate from XP.

## Decision

1. **Weekly Ops are derived, not tracked.** Three objectives per ISO week (Monday–Sunday, local time) are picked deterministically from a small catalogue (`src/core/learning/weekly.ts`), but only among objectives the learner can actually do right now (e.g. no Memory Sync objective before any skill is scheduled). Progress is computed from timestamps that already exist in the save data (`solvedAt`, `completedAt`, ledger `review:*`, trial `lastAt`) — there is no counter that could drift. The pick is persisted on the first action of a week so it stays stable.
2. **Separate settlement transaction.** Weekly XP (`weekly:<week>:<objective>` 25 XP, `weekly:<week>:all` 50 XP) is granted by `GameService.settleWeekly()`, which the host calls after every saved action — not inside the action's own transaction. Every reward therefore has exactly one cause, and the reward overlay shows weekly XP as its own entry. The UI says "bonus earned" only when the ledger entry exists.
3. **No weekly streak, no carry-over.** A new week starts empty; missed weeks are never mentioned.
4. **Specialisations are focus, not gates.** A skill tree may declare `specializations` (named node groups). Choosing one per course (`save.specializations[packId]`) marks its nodes in the tree and adds a *focus* recommendation (first open, unlocked item of the course that trains the area). It never locks, unlocks or rewards anything by itself; the *Specialist* achievement is judged by competence (every node of an area at *independent*).
5. **"More skill trees"** stays content work for Phase 4 (technology paths); 2.4 ships the mechanism.

## Consequences

- Weekly Ops cost no extra bookkeeping and survive imports/exports unchanged; old saves load with defaults.
- Rewards stay auditable: the ledger shows which week and which objective granted XP.
- Specialisations are pure data in `skilltree.json` and validated by the loader (unknown nodes are content issues).
