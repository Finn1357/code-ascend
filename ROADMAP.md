# CODE//ASCEND — Roadmap & honest status

Last updated: 2026-11-29 · Version 0.9.0

Legend: ✅ done and verified · 🟡 implemented, partially verified · ⏳ planned · ❌ not started

## Phase 1 — Genesis (vertical slice) — **✅ complete, with the limitations listed below**

| Requirement | Status | Evidence |
|---|---|---|
| Installable VS Code extension | ✅ | `npm run package` → `code-ascend-0.1.0.vsix`; integration tests activate it in VS Code stable |
| Command Center | ✅ | `src/webview/views/CommandCenter.tsx`; visually checked in 4 themes, EN/DE, 640 px width |
| Own design system | ✅ | `src/webview/design/*`, [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), 8 themes |
| Onboarding (cinematic intro + profile + personalised path) | ✅ | `Boot.tsx`, `Onboarding.tsx`; skip-able (Esc), reduced-motion aware |
| Local profile, persistent progress | ✅ | `FileStore` (atomic write + backup + corrupt-file recovery), unit + integration tests |
| Python introduction course | ✅ | `content/packs/python-core`: 6 modules, 14 lessons |
| Interactive tutorials | ✅ | runnable lesson code (real execution) + retrieval checks; every block verified by `test:content` |
| ≥ 20 verified challenges, multiple types | ✅ | 27 missions, 10 types; every solution passes, every starter fails, every predicted output matches real execution |
| Real code execution and tests | ✅ | `ascend_harness.py` + `PythonExecutor`; 13 harness tests + 4 runner tests + integration test |
| Tiered hints | ✅ | 3 tiers per mission (enforced by schema test), reveal-solution flow |
| XP and levels | ✅ | idempotent ledger, unit-tested anti-farming |
| First achievements | ✅ | 21 achievable (4 hidden), rule-based, unit-tested |
| Interactive skill tree | ✅ | zoom/pan/keyboard, 5 node states, details panel |
| ≥ 1 boss battle | ✅ | *The Corrupted Core*, 3 stages, HP from real results |
| First small capstone project | ✅ | *Neon Market*, 4 sequential milestones, CLI, export to folder |
| Documentation set | ✅ | all 10 files from the brief + ADRs |

### Known limitations (Phase 1)

- **Docker sandbox** — implemented and unit-tested at argument level; *not verified live* because no Docker daemon was running on the build machine. 🟡
- **Platforms** — developed and tested on Windows 11. POSIX paths (process-group kill, `resource` limits in the harness) are implemented but not yet run on macOS/Linux. 🟡
- **Course language** — UI in English and German; course content is English only.
- **Platforms** apply to the Node harness as well (developed and tested on Windows 11).
- ~~Mission files live in VS Code's global storage only~~ — configurable since 0.7.0 (`codeAscend.missions.folder`).
- **Accessibility** — keyboard navigation, focus styles, reduced motion, live regions and a VS Code-native theme are built in; no formal WCAG audit yet (Phase 5).
- **Sound** — synthesised effects are implemented but off by default and not covered by automated tests.
- ~~No ESLint~~ — ESLint, design-token lint and a formatting check since 0.8.0 (`npm run check`).
- Ranks above *Architect* need a lot of content; *Cyber Overlord* (bosses in two languages) became reachable with the JavaScript boss in 0.2.0.

## Phase 2 — Expansion — ✅ complete (milestones 2.1–2.6), limitations below

| Milestone | Scope | Status |
|---|---|---|
| **2.1 Polyglot** (v0.2.0) | Language-agnostic execution pipeline, Node.js harness, host-side JS analysis, Node detection with VS Code's built-in runtime as fallback, JavaScript course *Neon Runtime* (4 modules, 6 lessons, 13 missions incl. boss), course switching, per-language sandbox and runtime status | ✅ 269 Vitest tests (144 real-execution content checks across both packs), 6 VS Code integration tests incl. a JavaScript mission, VSIX built ([ADR 0007](docs/adr/0007-polyglot-runtime.md)) |
| **2.2 TypeScript** (v0.3.0) | Strict type check in the host as a required quality result, position-preserving type erasure (ts-blank-space) on the Node harness, lazily loaded compiler bundle, editor parity via per-mission `tsconfig.json`; TypeScript course *Type Grid* (3 modules, 4 lessons, 10 missions incl. boss) | ✅ 329 Vitest tests (191 real-execution content checks across three packs), 7 VS Code integration tests incl. a TypeScript mission, VSIX built ([ADR 0008](docs/adr/0008-typescript-missions.md)) |
| **2.3 Modes** (v0.4.0) | Modes page; trials **Speed Run** and **Nightmare** on solved missions; new mission types **Code Review**, **Debugging Detective** and **Test Writing** (mutation testing in both harnesses); **Legacy Code** as a collection of the refactor missions; *Field Ops* module with 7 missions across the three courses on new leaf skill nodes | ✅ 365 Vitest tests (incl. proof tests for every review finding, real detective evidence and real mutants), 8 VS Code integration tests incl. a test-writing mission and a Speed Run, VSIX built ([ADR 0009](docs/adr/0009-modes-and-new-mission-types.md)). **Broken System** moved to 2.6 (needs multi-file projects) |
| **2.4 Weekly & specialisation** (v0.5.0) | **Weekly Ops** (three optional objectives per ISO week, derived from real activity, XP once per objective and week, no streak) and **specialisations** (focus areas per course in the skill tree, ★ markers, focus recommendation, *Specialist* achievement) | ✅ 376 Vitest tests, 8 VS Code integration tests (incl. Weekly Ops settled by the host after a real onboarding), VSIX built ([ADR 0010](docs/adr/0010-weekly-ops-and-specializations.md)). **More skill trees** are content work and move to Phase 4 (technology paths) |
| **2.5 Practice & stats** (v0.6.0) | Memory Sync with code-reading items (predict the output of verified lesson examples, max. 2 per session); statistics page with estimated active time, solved per week, accuracy rates, breakdowns by course and type, per-skill competence history | ✅ 387 Vitest tests (incl. active-time estimate, level-up history, insights, predict review items, shared-default regression), 8 VS Code integration tests, VSIX built. Re-solving whole code missions inside a review session stays with the trials (Speed Run) instead of the review flow |
| **2.6 Projects & tooling — part 1** (v0.7.0) | **Multi-file missions** (Python, JavaScript), **Broken System** mission type with *Relay Station* and *Cargo Router*, **configurable mission folder** (own subfolder only), release guard + Git tags for correct version names | ✅ 401 Vitest tests (the release notes said 397; recounted on the clean `v0.7.0` tree), incl. real multi-file runs in both harnesses; 9 VS Code integration tests (incl. a multi-file mission repaired through unsaved editor documents), VSIX built |
| **2.6 Project systems & multi-file TypeScript — part 2** (v0.8.0) | **ES modules** (JS/TS, line-preserving conversion), **multi-file TypeScript** type-checked as one program under Node's type-stripping rules, **TypeScript test writing** (*Shield Grid*), **project tiers** (guided / semi-guided / independent / capstone), capstones *Signal Archive* (JS) and *Dispatch Board* (TS), **standalone export with generated tests**, ESLint + token lint + format check + manual CI workflow | ✅ 436 Vitest tests (incl. every built-in project exported and its generated tests run with `node --test` / `python -m unittest`), 10 VS Code integration tests (incl. the TS capstone solved through unsaved documents), ESLint 0 problems ([ADR 0011](docs/adr/0011-modules-typescript-projects-and-tiers.md)) |

### Known limitations (2.6 part 2)

- **Tiers without content:** *semi-guided* and *independent* have rules, loader checks and tests, but no project uses them yet (Neon Market is guided, the two new projects are capstones) — see [CONTENT_BACKLOG.md](CONTENT_BACKLOG.md).
- ES modules are converted to CommonJS: no live bindings; `import.meta`, dynamic `import()` and top-level `await` are rejected with a hint.
- Exported TypeScript projects need Node ≥ 22.18 (type stripping); `npm run typecheck` in an export needs `npm install` (TypeScript + `@types/node` as optional dev dependencies).
- Type errors in a file other than the main file are reported in the results with file and line, but editor squiggles from CODE//ASCEND appear on the main file only (VS Code's own TypeScript service still marks the other files, using the same `tsconfig.json`).
- The CI workflow has not run yet (manual trigger, owner's decision) — macOS/Linux remain unverified.

### Known limitations (2.6 part 1)

- ~~Multi-file missions for Python and JavaScript only~~ — TypeScript since 0.8.0.
- ~~JavaScript sibling files only via `require`~~ — ES modules since 0.8.0.
- A different mission folder takes effect after a window reload; existing mission files are not moved.

### Known limitations (2.5)

- Active time is an estimate from the gaps between actions (≤ 5 min). Reading or thinking without any action is not counted.
- Review sessions contain retrieval questions and code-reading items; writing code is practised through Speed Run / Nightmare trials, not inside Memory Sync.

### Known limitations (2.4)

- No additional skill trees yet — specialisations group the existing nodes; new technology trees are Phase 4 content.
- Weekly objectives come from a fixed catalogue of six; their texts are localised, the XP reasons in the ledger are English.

### Known limitations (2.3)

- ~~Test Writing for Python and JavaScript only~~ — TypeScript since 0.8.0 (*Shield Grid*).
- Speed Run times are measured by the extension from the start of the trial to the solving test run; they are personal records on this machine, not a competition. Trials reset the mission file to its starter code (with a confirmation).
- Code Review findings of the categories readability / error handling / security are curated content; only behavioural bugs can be proven by execution (each review has at least one).
- Field Ops content is small (7 missions); more cases per course will follow with later content updates.

### Known limitations (2.1 / 2.2)

- TypeScript missions use erasable syntax only: `enum`, `namespace` and constructor parameter properties are rejected with a hint (by design, ADR 0008).
- ~~No TypeScript capstone~~ — *Dispatch Board* since 0.8.0.
- The compiler bundle makes the VSIX ~1.8 MB (was ~0.6 MB); it is loaded only on the first TypeScript run.

- ~~No JavaScript capstone~~ — *Signal Archive* since 0.8.0.
- ~~JavaScript missions are plain scripts only~~ — ES modules since 0.8.0.
- The Docker sandbox for JavaScript (`node:22-alpine`) is implemented like the Python one but, like it, not verified against a live Docker daemon.
- Course content is English only; the UI is English and German.

## 0.9.0 — Knowledge Expansion — ✅ done (2026-11-29)

| Goal | Status | Evidence |
|---|---|---|
| First semi-guided project | ✅ | *The Blackout Protocol* (Python, finale of Operation Blackout); generated standalone tests pass on the solution, fail on the starter |
| First independent project | ✅ | *Crew Ledger* (JavaScript): specification, sample data and acceptance criteria only; comment-only starter |
| Modules taught | ✅ | lessons *Modules: import & export* (JS) and *Modules & import type* (TS); *Import Fault* broken system |
| TypeScript detective | ✅ | *The Silent Fallback* — real evidence, proof tests |
| Content expansion (target 40 lessons / 100 missions) | ✅ | **41 lessons, 100 missions, 5 projects**; competence matrix and gaps in [CONTENT_BACKLOG.md](CONTENT_BACKLOG.md) |
| Tutorial experience | ✅ | syntax breakdown, common mistakes, experiments with real execution, tables ([ADR 0012](docs/adr/0012-lesson-blocks-operations-live-bindings.md)) |
| Operation chains | ✅ | *Operation Blackout*: 5 missions + semi-guided finale, progress in path and mission view, *Lights On* |
| Short sessions & meaningful progress | ✅ | quick session (≈ 5/15/30/60+ min, no timer), "What you can do now" |
| Technical debt & security | ✅ | live module bindings, missing-export errors, symlink-safe module loader, export guards, Node version warning, security regression tests; dev-only audit findings analysed (TECHNICAL_DEBT #8) |
| Codex & localisation prepared | ✅ design | [ADR 0013](docs/adr/0013-developer-codex-and-content-localisation.md) — proposed, implementation in 0.10.0 |
| Verification | ✅ / 🟡 | 605 Vitest tests (1 skipped: symlinks on Windows), 11 VS Code integration tests, browser screenshots — **on Windows only**; CI (macOS/Linux/Python 3.9) prepared but not run |

### Known limitations (0.9.0)

- Course content is English only; German content is 0.10.0 (design ready).
- The Codex does not exist yet — breakdowns explain syntax inside lessons only.
- Only one operation chain (Python). JavaScript and TypeScript have no chain yet.
- Quick-session budgets come from the content's `minutes` estimates, not from the learner's own pace.
- `import.meta`, dynamic `import()` and top-level `await` remain unsupported in missions (clear errors).
- macOS, Linux, Python 3.9 and the Docker sandbox are still unverified.

## Next releases (plan, see [NEXT_STEPS.md](NEXT_STEPS.md))

**Owner priority since 2026-12-01:** Phase 4 languages first, Java leading; NEXUS (Phase 3, the AI assistant with API access) is postponed — confirmed again by the owner on 2026-12-03. The Java engine exists and the Java course is drafted (6 modules, 10 lessons, 23 missions incl. a boss) — it becomes a release only after the harness and every output were verified with a real JDK. New verified Python/JavaScript/TypeScript modules (*Data Files*, *Object Lab*, *Typed Classes*) are on `main`, not released yet.

| Version | Focus |
|---|---|
| next | **Java course "Iron Protocol" playable** — install a JDK 17+ ([docs/TOOLCHAINS.md](docs/TOOLCHAINS.md)), verify the Java harness, `npm run drafts:fill` + `npm run drafts:test`, move the pack from `content/drafts` to `content/packs`; ships together with the new Python/JS/TS modules |
| 0.10.0 | Developer Codex (searchable entries linked from lessons, breakdowns and errors) and German course content (overlays, ADR 0013) |
| 0.11.0 | NEXUS Phase 3 foundation: provider interface, SecretStorage, opt-in, no automatic paid use |
| … | More content (CONTENT_BACKLOG P1), Phase 4 preparation (Content Creator SDK, pack import with trust levels), audits |
| 1.0.0 | Marketplace release after the license decision, audits and cross-platform verification |

## Phase 3 — NEXUS Protocol — ⏸ postponed (owner, 2026-12-01)

- `AIProvider` interface (Anthropic, OpenAI, Ollama, OpenAI-compatible) with keys in SecretStorage
- Socratic tutoring policy, AI hints after built-in tiers, AI code review
- Validated AI-generated exercises (must pass the harness with a reference solution before being shown)

## Phase 4 — Multiverse — 🚧 started (2026-12-01)

- **Java** ([ADR 0014](docs/adr/0014-java-as-a-fourth-language.md)) — 🟡 engine implemented, **not yet executed**: JDK 17+ detection (setting, PATH, `JAVA_HOME`), trusted harness with in-memory compilation and reflection-based tests (call / expr / stdout / raises, typed argument conversion incl. generics, arrays, records), Java quality rules (`require-function`, `forbid-call`, `require-call`), Java sandbox, Docker image `eclipse-temurin:21-jdk`. Verified by unit tests without a JDK: registry, file naming, detection, executor command, previews, draft pack schema. **Not verified:** the harness itself — its 10 tests skip without a JDK (none on the development machine). The harness formats with `Locale.ROOT` (same output on every machine). Course *Iron Protocol* as a draft in `content/drafts/java-core`, not shipped: 6 modules (Iron Boot, Control Grid, Cargo Bay, Object Forge, Fault Lines, boss *The Iron Colossus*), 10 lessons, 23 missions, 12 skill nodes, 2 specialisations — schema-checked, every output still `?fill`, no solution compiled yet. `npm run drafts:fill` / `drafts:test` verify it in one go once a JDK is installed. Not yet for Java: test-writing missions, project export.
- **Next languages** (C#, Go, Rust, C/C++) — ⏳ not started; each needs its toolchain on the development machine first (links: [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md)).
- More languages and technology paths; specialisations (Web, Backend, Game Dev, AI, Data, Systems…)
- Content Creator SDK: documented schemas, CLI validator, example packs, pack import with trust levels
- Extended portfolio; optional community sharing (no server required for core use)

## Phase 5 — Ascension — ⏳

- Accessibility and security audits, performance profiling, content QA pass
- Optional prestige levels
- Marketplace preparation (license decision, publisher, screenshots), signed VSIX releases
