# ADR 0009 — Modes, trials and three new mission types

Status: Accepted · 2026-11-28 · Milestone 2.3

## Context

The brief asks for optional special modes (Speed Run, Nightmare, Broken System, Legacy Code) and further challenge types (Test Writing, Code Review, Debugging Detective). Constraints that shape the design:

- Timers may only exist in optional challenges, never in regular learning missions.
- XP must not be farmable; competence ≠ XP.
- Never fake results: every grade must come from real execution or from explicit, verifiable content.
- New content must not lock skill-tree nodes a learner has already unlocked.

## Decision

1. **Trials replay solved missions.** Speed Run and Nightmare are *modes of an existing code mission*, not new content. `GameService.startTrial` stores one `activeTrial` in the save data; the host resets the mission file to its starter code (after a confirmation). During a trial hints, reveal, solution and explanation are unavailable. Speed Run time = host clock from start to the solving test run. Nightmare conceals test names, values and runtime-error lines (`concealForNightmare`) but keeps syntax errors and required quality checks. XP: `speedrun:<id>` (15) and `nightmare:<id>` (40 % of base XP) — once per mission; records give no XP.
2. **Code Review and Debugging Detective share one mission shape** (`ReviewChallenge`): a read-only snippet, findings (lines + category), a corrected version and **proof tests** that `test:content` runs against both (must fail on the snippet, must pass on the fix, and the snippet must compile/type-check — so the failure is behavioural). Detective cases add *evidence* (stdout and error of the snippet), verified against real execution, and a root-cause question. Grading is pure (`src/core/challenges/review.ts`); feedback names spotted findings but never reveals where missed ones are.
3. **Test Writing is mutation testing in the trusted harnesses.** A new harness mode `mutation` loads each subject (the reference, then every mutant) fresh and runs the learner's tests against it — Python: `def test_*` + `assert`, the module injected into `sys.modules` under its import name; Node: `test(name, fn)` + `node:assert/strict`, subject globals in a fresh `vm` context. Mutant sources are written to the private run folder (Docker: `/out`), never into the mission folder. Solved = all tests pass on the reference, every mutant fails at least one test, and at least `minTests` tests exist.
4. **New content goes into new leaf skill nodes** (`*.code-reading`, `*.testing`) and a *Field Ops* module at the end of each course, because node satisfaction requires *all* items of a node — adding items to existing nodes would re-lock dependents for current players.
5. **Planned modes are labelled, not faked.** Broken System needs multi-file projects and is shown as planned for 2.6; TypeScript test writing is rejected by the loader until cross-file type checking exists.

## Consequences

- Three content types with real verification and one generic modes page; the boss/stage engine stays untouched.
- `activeTrial` is persistent: a trial survives a restart; the clock keeps running (documented).
- The save format gains `trials`, `activeTrial` and `stats.bugsFound` with defaults — old saves load unchanged (no migration needed).
- Both harnesses got a third mode; each is covered by real-execution tests (`test/unit/execution/mutation.test.ts`).
