# Changelog

## 0.3.0 — Phase 2, milestone 2.2 "TypeScript" (2026-11-28)

- **TypeScript course** *Type Grid*: 3 modules, 4 interactive lessons, 10 missions (fix / write / quiz / predict-output / refactor / boss), including the boss battle *The Type Warden* (validating `unknown` data with type guards and generics).
- **Strict type checking as part of grading**: the real TypeScript compiler (6.0) checks every run in strict mode; type errors are reported as the `typecheck` quality result and block solving, while the tests still run. Each TypeScript mission folder gets a matching `tsconfig.json`, so the editor shows the same errors live.
- **Execution via type erasure** (ts-blank-space): types are replaced by whitespace, so runtime errors point to the right line of the `.ts` file. Non-erasable syntax (`enum`, `namespace`, parameter properties) is rejected with a suggestion.
- New quality rule `no-any`. The compiler is a separate, lazily loaded bundle — activation stays as fast as before.
- Course switch, sandbox and runtime status now cover three languages; onboarding offers TypeScript as a first language.
- NEXUS syntax-error lines are language-neutral (they mentioned Python in JavaScript missions).
- THIRD_PARTY_NOTICES now lists acorn (shipped since 0.2.0), TypeScript and ts-blank-space.

## 0.2.0 — Phase 2 "Expansion", milestone 2.1 "Polyglot" (2026-11-28)

- **JavaScript course** *Neon Runtime*: 4 modules, 6 interactive lessons, 13 missions (write / fix / refactor / algorithm / predict-output / quiz / boss), including the boss battle *The Kernel Daemon*. Every solution, starter, snippet and lesson block is verified by real execution.
- **Polyglot runtime**: shared execution pipeline for all languages, new Node.js harness (per-test VM contexts, timeouts, async support, output caps), host-side JavaScript syntax check and quality rules (`no-var`, `strict-equality`, `no-empty-catch`, plus the existing rule types on the ESTree AST).
- **No install needed for JavaScript**: Node is detected on the PATH, otherwise VS Code's built-in runtime is used. New machine-scoped settings `codeAscend.execution.nodePath` and `codeAscend.execution.nodeDockerImage`.
- **Course switching**: choose Python or JavaScript in onboarding and switch any time in the path and skill-tree views; progress is kept per course. Sandbox per language. Runtime status per language in the profile.
- **Polyglot** achievement and the *Cyber Overlord* rank gate (bosses in two languages) are now reachable.
- Daily challenge no longer duplicates the primary recommendation and stays within the active course.
- Integration tests start from a clean profile and cover a JavaScript mission plus the embedded Node runtime.

## 0.1.0 — Phase 1 "Genesis" (2026-11-28)

First vertical slice.

- Cinematic, skippable boot sequence and 8-step onboarding with a personalised path (skip modules, intensity, story mode, NEXUS personality, EN/DE interface).
- Command Center: next objective with reasons, learning path, boss card, daily challenge, Memory Sync, active missions, skill-tree preview, achievements, statistics, personal bests, technologies, portfolio, sandbox.
- Python course *Genesis Protocol*: 6 modules, 14 interactive lessons, 27 missions (write/complete/fix/refactor/algorithm/optimize/predict-output/quiz), 1 boss battle (*The Corrupted Core*), 1 capstone project (*Neon Market*).
- Real execution: trusted Python harness, declarative tests, hidden tests, AST quality checks, bonus objectives, per-test watchdogs, editor diagnostics, optional Docker sandbox.
- Progression: idempotent XP ledger, level curve, 8 ranks with competence gates, skill points, competence model (seen → transfer), spaced repetition, 21 achievable achievements (4 hidden; Polyglot and Git Happens appear with future packs), 8 themes.
- Interactive, zoomable, keyboard-accessible skill tree.
- Local-only, versioned save file with export, import and delete.
