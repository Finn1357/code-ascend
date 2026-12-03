# Changelog

## Unreleased — Phase 4 "Multiverse": Java (in progress)

- **Java engine** ([ADR 0014](docs/adr/0014-java-as-a-fourth-language.md)): detection of a JDK 17+ (`codeAscend.execution.javaPath`, PATH, `JAVA_HOME`; clear messages for an old Java or a runtime without compiler), a trusted harness that compiles mission files in memory and runs the usual test kinds by reflection (typed argument conversion including generics, arrays and records), Java test previews, a Java sandbox, Docker image `eclipse-temurin:21-jdk`.
- **Not playable yet:** there is no Java course in the extension. The harness has not been executed — no JDK was available while it was written. The course *Iron Protocol* exists as a draft (`content/drafts/java-core`, now **6 modules, 10 lessons, 23 missions**: control flow and switch expressions, loops, arrays and collections, maps and sets, classes, records and equality, exceptions, Optional, and the boss *The Iron Colossus*) and ships only after its outputs came from real runs and every test passed with a JDK.
- The Java harness now formats with `Locale.ROOT`, so `String.format("%.1f", …)` prints `2.5` on every machine (a German system would print `2,5`).
- `npm run drafts:fill` / `npm run drafts:test` verify a course draft exactly like a shipped pack; the test fails when the draft's language has no toolchain on the machine.
- NEXUS (the AI assistant, Phase 3) is postponed at the owner's request.
- The released VSIX packages are now versioned in the repository.

### New content (verified by real runs, not released yet)

**47 lessons (was 41), 113 missions (was 100).**

- **Python — *Data Files*:** JSON & CSV (what changes on the way to text and back, broken input, `csv.DictReader`/`DictWriter`), Files & Paths (`pathlib`, encodings, `glob`); missions *JSON Round Trip*, *Crew CSV*, *Config Loader* (alias, swallowed error, shallow copy) and *Download Sorter*.
- **JavaScript — *Object Lab*:** Classes & `this` (`#private` fields, getters, `static`, `extends`, lost `this`), JSON (what `stringify` drops or converts, revivers, `SyntaxError`); missions *This Trace*, *Squad Roster*, *Lost This*, *JSON Trace* and *Save File* — the first `complete-code` mission in JavaScript.
- **TypeScript — *Typed Classes*:** Classes in TypeScript (`implements`, `readonly`, `private` versus `#private` after type erasure, why parameter properties are not erasable), Intersection Types (`A & B` versus `A | B`); missions *Private Trace*, *Dock Registry*, *Access Violation* and *Merge Profiles*.
- Every new item sits on a new leaf skill node (`py.data-formats`, `py.files`, `js.classes`, `js.json`, `ts.classes`, `ts.intersections`), so existing saves keep their unlocked nodes.
- [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md): official download pages and `winget` commands for every toolchain (Python, Node.js, a JDK, and the planned .NET, Go, Rust, C/C++).

## 0.9.0 — "Knowledge Expansion" (2026-11-29)

**Content: 41 lessons (was 24), 100 missions (was 62), 5 projects (was 3)** — every new lesson output and every mission verified by real execution.

- **Python:** The Format Mini-Language, Sets & Tuples, Parameters & Scope, Iterators & Generators, Dataclasses & Type Hints, and a new module *Deep Core* with Regular Expressions, Context Managers and Decorators — each with write, predict and fix missions (endless-stream generators, a context-manager airlock, an audit-trail decorator, a regex scanner …).
- **JavaScript:** Coercion & Truthiness, Destructuring/Spread/Rest, Scope & Closures, Modules (import/export), and a new module *Async Ops* (promises, async/await, the event loop) — with missions such as *Queue Order*, *Relay Retry*, *Forgotten Await*, *Loop Capture* and *Import Fault*.
- **TypeScript:** Modules & `import type`, and a new module *Type Toolkit* with Utility Types & Readonly, Discriminated Unions & `never`, and Result Types — plus a debugging detective case, *The Silent Fallback* (`||` vs `??` and an unchecked cast).
- **First semi-guided project:** *The Blackout Protocol* (Python) — clean, parse, validate and report a corrupted log; the architecture is prepared, the implementation is yours.
- **First independent project:** *Crew Ledger* (JavaScript) — split shared expenses and settle them, exact to the cent. Only a specification, sample data and acceptance criteria; no hints, no prepared code.
- **Operation chains:** missions can tell one connected story. *Operation Blackout* (Python) is six missions — parse, decode, repair, recover, rebuild — ending in the semi-guided project. Each mission stays playable on its own; the path shows "n/6 systems restored". New achievement *Lights On*.

### Lessons that explain more

- **Syntax breakdown:** a line of code taken apart piece by piece; pointing at (or focusing) a part highlights it in the code. Used for format specs, imports, destructuring, closures, `never` checks and more.
- **Experiments:** press *Experiment* on any runnable example, change it, and run your version for real.
- **Common mistakes** and **try this** boxes in the new lessons; tables in lessons. The existing strings lesson got a breakdown of `f"{credits:.2f}"`.

### Command Center

- **Quick session:** a next step for about 5, 15, 30 minutes or an hour+ (Memory Sync when skills are due). No timer — just a suggestion that fits; it says when the rest of a course is still locked.
- **What you can do now:** your latest competence levels as skills ("Shape numbers and text exactly …"), not as points.

### Under the hood

- **ES modules behave like Node's:** imports are live (an exported counter changes for the importer), circular imports resolve, and importing a name another module does not export stops at the import line with Node's own message.
- **Security:** the mission module loader compares real paths, so a symbolic link cannot lead out of the mission folder; exports only write plain file names; exporting a TypeScript project warns when your Node.js is too old (or only VS Code's built-in Node is available) to run it. New security regression tests.
- **CI** (manual start only): Python 3.9 is tested too, plus timeouts and test results as artifacts. Not run yet — starting it is the owner's decision.
- `npm run content:fill` fills lesson and predict outputs from real runs, so authors never type an output by hand.

## 0.8.0 — Phase 2, milestone 2.6 part 2 "Project systems & multi-file TypeScript" (2026-11-29)

- **ES modules in JavaScript missions**: `import` / `export` work across the files of a mission (named, default, namespace and side-effect imports, re-exports, `export *`). The code is converted to the harness's module loader line by line, so error lines still point at your code. `import.meta`, dynamic `import()` and top-level `await` are reported with a hint.
- **Multi-file TypeScript**: all `.ts` files of a mission are type-checked together — a wrong type in one file shows up where it is used in another, with the file name in the message. Imports may use the `.ts` extension, exactly as Node runs TypeScript natively.
- **Node's type-stripping rules**: TypeScript missions now require `import type` for type-only imports and erasable syntax only (`verbatimModuleSyntax`, `erasableSyntaxOnly`) — so mission code runs unchanged with `node file.ts`. Mission folders created by 0.3–0.7 get the updated `tsconfig.json` automatically, unless you edited it.
- **TypeScript test writing**: new mission *Shield Grid* (TypeScript Field Ops, new skill node *Testing*) — typed tests against six mutants; tests that call the code with wrong types fail the type check.
- **Project tiers**: *guided*, *semi-guided*, *independent* and *capstone*, each a fixed contract about help (hints, reveal, hidden tests, milestones) shown in the mission view. Project XP scales with the tier. *Neon Market* is guided.
- **Two capstones**: *Signal Archive* (JavaScript — a log analyser in four ES modules) and *Dispatch Board* (TypeScript — validation from `unknown`, a generic `groupBy`, a scheduler, a `Result<T>` type across three files). Four sequential milestones each, more than half of the tests hidden, one hint, no solution to reveal; new skill nodes after the bosses.
- **Standalone export**: exporting a finished project now writes a real project — all its files, **tests generated from the mission's checks** (visible and hidden) for `python -m unittest` or `node --test`, a `package.json` (JavaScript/TypeScript), a `tsconfig.json` for an optional `npm run typecheck`, README and `.gitignore`. No dependencies are needed to run the program or the tests. Exporting into an existing folder asks first. Verified by running the generated tests of every built-in project with the real runners.
- **Tooling**: ESLint (flat config, typescript-eslint, React hooks rules, the layering and no-raw-HTML rules as lint rules), design-token lint (`npm run lint:tokens`), a formatting check with `.editorconfig` (`npm run lint:format`), `npm run check` for everything, and a CI workflow that runs on manual start only.
- Fixes found by the new lint: an unstable dependency in the skill tree layout, dead code in the controller and the extension entry point.

## 0.7.0 — Phase 2, milestone 2.6 part 1 "Projects & tooling" (2026-11-29)

- **Multi-file missions** (Python, JavaScript): a mission can consist of several files in its folder. Python imports sibling modules normally; JavaScript loads them with `require('./…')` — inside the same sandbox, limited to the mission folder. Sibling modules are loaded fresh for every test, and error traces name the file (`frames.py, line 12`). The mission view lists every file with an *open* button; runs save all files first; reset and trials restore all of them.
- **Broken System** is playable: a new mission type — a small application spread over three files with four *connected* faults. *Relay Station* (Python) and *Cargo Router* (JavaScript) in the Field Ops modules; listed on the Modes page.
- **Configurable mission folder** (`codeAscend.missions.folder`, machine scope): mission files can live in a folder of your choice. CODE//ASCEND creates its own `code-ascend-missions` subfolder there and only ever writes and deletes inside it.
- **Correct version names**: every VSIX in the project folder was checked (file name = version inside = content). The mislabeled `code-ascend-0.2.0.vsix` (a pre-release build of 0.3.0) was moved to the recycle bin — a genuine 0.2.0 cannot be rebuilt because it was never committed. Git tags `v0.3.0`–`v0.7.0` mark every release. A release guard (`scripts/check-release.mjs`) now runs before `npm run package`: the version must be the newest changelog entry and an existing VSIX of that version is never overwritten.
- **Fix — Windows robustness**: on Windows a virus scanner or a sync client (OneDrive) can briefly hold a freshly written file; the test runner then failed with "EPERM … rename" (about one run in three while the project sat in a OneDrive folder). Both harnesses and the save store now retry briefly and, as a last resort, write directly. Found through a flaky integration test, confirmed with the error detail, verified with 5 consecutive green runs.
- When the test runner itself crashes, the message now includes the first line of the cause ("please report it") instead of only "this is a bug".

## 0.6.0 — Phase 2, milestone 2.5 "Practice & stats" (2026-11-29)

- **Memory Sync reads code**: besides multiple choice, sessions now include up to two "What does this code print?" items taken from the lesson examples — every one of them has a verified output (the content tests run all lesson code). Graded with the same normalisation as predict-the-output missions.
- **Statistics page** (Command Center → Statistics → *Details*): estimated active time per day (last 14 days), missions solved per week (last 8 weeks), solo rate, first-try rate, test runs per solved code mission, progress by course and by mission type, and a **per-skill history** showing when each competence level was reached. Charts are keyboard-accessible (focus + arrow keys show the same tooltip as hover) and have a table view.
- **Active time is an honest estimate**: the gap between two actions counts when it is at most 5 minutes; longer pauses count as zero (under-counting, never inflating). Labelled as an estimate everywhere.
- Competence level-ups are now recorded with their date; older saves derive the history from existing evidence.
- Fix: new or loaded save states no longer share nested default objects (zod reuses default values); every save is a deep copy now. Found by a new test.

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
