# Changelog

## 0.5.0 — Phase 2, milestone 2.4 "Weekly & specialisation" (2026-11-29)

- **Weekly Ops** in the Command Center: three optional objectives per calendar week (e.g. solve 3 missions, solve one solo, finish a Memory Sync, solve a Field Ops mission, finish a trial). Only objectives you can actually do are picked; progress comes from what you did anyway. 25 XP per objective and 50 XP for all of them, once per week — and no weekly streak: skipping a week costs nothing.
- **Specialisations** in the skill tree: choose a focus per course (Python: Bug Hunter, Data Wrangler, Architect · JavaScript: Bug Hunter, Data Wrangler · TypeScript: Type Guardian, Type Architect). Its skills get a ★ marker and your recommendations suggest a matching mission. Nothing is locked or unlocked by it; change it any time.
- New achievements *Specialist* (every skill of one area at Independent) and *Weekly Operator*; a Modes card in the Command Center.
- Fixes: the Daily Challenge no longer claims "all short missions cleared" when there is simply no alternative to the next objective; the Weekly Ops card only says "bonus earned" once the XP is really in the ledger.

## 0.4.0 — Phase 2, milestone 2.3 "Modes" (2026-11-28)

- **Modes page** (new tab *Modes*): every optional way to practise in one place. Everything there is voluntary; regular missions still never run against a clock.
- **Speed Run**: replay any solved code mission from its starter code against your own best time. Hints and the solution are switched off during the run; the first finished run of a mission gives 15 XP once, records themselves give none.
- **Nightmare**: replay a solved boss or difficulty-3+ mission with no hints, no test names, inputs or expected values and no solution — only the number of passing checks (syntax errors and required quality checks stay visible). First clear: 40 % of the mission's XP, once.
- **New mission type — Code Review**: flag the problem lines of a read-only snippet and name the category (bug, security, performance, readability, error handling). Every review contains at least one bug that is *proven by real execution*: proof tests fail on the snippet and pass on the corrected version.
- **New mission type — Debugging Detective**: a bug report plus the real output of the failing program (verified by the content tests) are the evidence; flag the line that *causes* the bug and answer the root-cause question.
- **New mission type — Test Writing** (Python, JavaScript): you write the tests; they must pass on the correct implementation and fail on every planted *mutant* — real mutation testing in both harnesses.
- **Field Ops** modules for all three courses: 7 new missions (Python: review, detective, test writing · JavaScript: review, detective, test writing · TypeScript: review) on new leaf skill nodes *Code Reading* and *Testing* — existing progress never gets locked by new content.
- **Legacy Code** lists the refactor missions as a collection; **Broken System** is shown as planned for 2.6 (it needs multi-file projects).
- 6 new achievements (Overclocked, New Record, Nightmare Walker, Mutant Hunter, Second Opinion, Case Closed); new NEXUS lines for trials and reviews.
- Fixes: onboarding no longer says TypeScript is "coming later"; the main navigation fits narrow panels; line endings are normalised to LF (`.gitattributes`).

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
