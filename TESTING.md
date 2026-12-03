# CODE//ASCEND — Testing

## 1. Test pyramid

| Layer | Tool | Location | What it proves |
|---|---|---|---|
| Unit | Vitest | `test/unit/**/*.test.ts` | Core engines: XP ledger idempotency, level/rank math, competence & spaced repetition, skill-tree states, achievements, recommendations, evaluator, lesson parser, schemas, save migrations, protocol validation, layering rules |
| Execution | Vitest + real Python / Node | `test/unit/execution/*.test.ts` | Process runner (timeouts, kill, output cap, env scrubbing) and both harnesses (every test kind, compare modes, async functions, syntax/runtime errors, quality rules, per-test timeouts, partial results) |
| Content | Vitest + real Python / Node | `test/content/*.test.ts` | Every built-in pack validates; every **reference solution passes** all its tests and quality rules; every starter **fails** (unless `starterMustFail: false`); every predict-output snippet produces exactly the stored output; every lesson `run` block executes and matches its `output` block; quiz answer indices are valid |
| Export | Vitest + real `node --test` / `python -m unittest` | `test/unit/export/*.test.ts` | Every built-in project is exported; the **generated tests pass on the reference solution and fail on the starter** with the ecosystem's own runner |
| Static | ESLint, token lint, format check | `eslint.config.mjs`, `scripts/lint-tokens.mjs`, `scripts/check-format.mjs` | Layering and webview safety rules, unused code, hooks rules; every used design token is defined and every theme complete; LF, final newline, no trailing whitespace or tabs |
| Integration | @vscode/test-cli + Mocha | `test/integration/**/*.test.ts` | Extension activates, commands are registered, the Command Center panel opens, a challenge file is materialised, the run-tests command executes the harness end-to-end |
| Visual / UX | Browser preview (`npm run preview`, `?fixture=progress&theme=…&lang=de`) | `src/webview/preview` | Manual visual QA with real core engines and real content. Phase 1 was checked with headless-Edge screenshots of all main views (4 themes, EN/DE, 640 px) and zero console errors; this is not yet an automated suite (roadmap) |

Python-dependent tests are skipped with a clear message when no Python ≥ 3.9 is found (`ASCEND_PYTHON` env var overrides detection). Node tests use `node` from the PATH (`ASCEND_NODE` overrides).

## 2. Commands

```bash
npm test                  # unit + execution + content tests (vitest run)
npm run test:unit         # unit tests only
npm run test:content      # content verification (requires Python)
npm run test:integration  # VS Code integration tests (downloads VS Code on first run)
npm run typecheck         # tsc for host+core and webview projects
npm run validate:content  # schema validation of all packs (fast, no Python)
npm run build             # production build (extension + webview)
npm run package           # release guard (version = CHANGELOG, no overwrite) + typecheck + build + VSIX
npm run lint              # ESLint (flat config)
npm run lint:tokens       # design tokens: defined, themes complete, no raw colours
npm run lint:format       # LF, final newline, no trailing whitespace / tabs (--fix via node scripts/check-format.mjs --fix)
npm run check             # typecheck + all linters + npm test — what CI runs before the build
npm run content:fill      # authoring: replace ?fill placeholders with the output of a real run
npm run drafts:fill       # the same for course drafts in content/drafts (e.g. Java)
npm run drafts:test       # content execution tests against content/drafts; fails without the draft's toolchain
```

**CI:** `.github/workflows/ci.yml` runs `npm run check`, the build and (optionally) the integration tests on Windows, Linux and macOS — **on manual start only** (Actions → CI → *Run workflow*). Automatic triggers would use the owner's Actions minutes and are the owner's decision ([NEXT_STEPS.md](NEXT_STEPS.md)). Until it has run, macOS/Linux remain unverified.

### Java (unreleased, ADR 0014)

- `test/unit/java.test.ts` runs everywhere: language registry, class/file names, detection against real `java` output formats (Temurin 21, a JRE 17 without compiler, Java 8), executor command, Java previews, export guard, the draft pack `content/drafts/java-core` against the real loader.
- `test/unit/execution/javaHarness.test.ts` (10 tests) needs a **JDK 17+** and skips itself otherwise. Detection order: `ASCEND_JAVA` (path to a `java` executable), `java` on the PATH, `$JAVA_HOME/bin/java`. **They have not run yet** — the development machine has no JDK.
- `test/content/execution.test.ts` and `npm run content:fill` pick up Java packs automatically once a JDK is found; without one, filling a Java output fails with "no java runtime on this machine" instead of guessing.

### Current numbers (0.9.0)

- Vitest: **605 tests passed, 1 skipped** in 30 files (Windows 11, Node 24.18, Python 3.14). The skipped one is the symlink regression test: creating symbolic links on Windows needs developer mode, so it skips itself there and runs on Linux/macOS. Content checks: **347** (41 lessons, 100 missions, 5 projects — every solution passes, every starter fails, every lesson and predict output equals a real run). New in 0.9.0: lesson building blocks (breakdown parsing, fragments must exist, segments add up to the code; tables), live module bindings (exporter counter seen by importers, circular imports, Node's missing-export error at the import line), operation chains (progress, steps, *Lights On*, loader rules), quick sessions and capabilities, security regressions (pack-root escapes, file names, export guards, experiment bounds, Node version check, symlinks), the new projects in the standalone export.
- VS Code integration: **11 tests** — new: an edited lesson block runs for real through the host, the original block still matches its verified output.
- Visual QA (browser preview, headless Edge, scripted): Command Center quick session + capabilities (EN, DE at 420 px without horizontal scroll), Operation Blackout in the path, chain mission header, lesson breakdown with mouse and keyboard focus, table, mistake callout, experiment editor; zero console errors.
- **Not run:** CI on macOS/Linux/Python 3.9 (manual workflow, owner's decision) and the Docker sandbox.

### Previous numbers (0.8.0)

- Vitest: **436 tests** in 26 files. New in 0.8.0: ES module conversion (every import/export form, line preservation, rejections), JavaScript ES modules across files, TypeScript projects (cross-file type errors with file names, TS2305, `.ts` imports, Node's type-stripping rules TS1484 / erasable syntax), TypeScript test writing against erased mutants, project tiers (contract, hint cap, no reveal, XP factor, the real capstone), the standalone export (every built-in project exported and run with `node --test` / `python -m unittest`; JSON → JS/Python literals) and content checks for *Signal Archive*, *Dispatch Board* and *Shield Grid*.
- VS Code integration: **10 tests** — new: the TypeScript capstone with `.ts` imports, type-checked across three files and solved through unsaved editor documents; the mission `tsconfig.json` carries the new options.
- Static: ESLint 0 problems, token lint ok (54 tokens, 8 themes, 35 files), format check ok (423 files).

### Earlier numbers

- Vitest: **397 tests** in 22 files. New in 0.7.0: multi-file runs in both harnesses (fresh sibling modules per test, file names in stack traces, no `require` outside the mission folder), the mission-folder rule (own subfolder only), and content checks for the two Broken System missions (all solution files pass, all starter files fail).
- 0.6.0: **387 tests** in 20 files. New in 0.6.0: active-time estimate (gap rule, recorded by every transaction), level-up history (incl. fallback for old saves), insights (charts, rates, breakdowns, empty state), predict review items (source filter, no leak of the expected output, grading, max. two per session) and a regression test that two saves never share nested default objects.
- 0.5.0: **376 tests** in 18 files. New in 0.5.0: Weekly Ops (ISO weeks incl. year boundaries, deterministic picks, progress only within the week, idempotent objective and completion XP, nothing before onboarding) and specialisations (choice per course, focus recommendation, *Specialist*, loader validation).
- 0.4.0: **365 tests** in 16 files (0.3.0: 329). New in 0.4.0: trials (Speed Run / Nightmare rules, records, anti-farming, concealment), review grading, and the harnesses' mutation mode for Python and Node (real runs: mutant caught / survived, test wrong on the reference, no tests, endless test). Content checks add, per review mission, "fixed version passes every proof test" and "snippet fails a proof test while compiling cleanly", per detective case "evidence equals real output", and for test-writing missions "reference test suite catches every mutant" / "starter suite does not".
- Previous suite (0.3.0): **329 tests** in 13 files — unit (progression, parser, game service, engines, storage, protocol, architecture, i18n, JavaScript static analysis), execution (process runner, Python harness, Node harness + Node detection, TypeScript type check / erasure / execution) and content (**191 checks**: Python — 20 reference solutions, 20 starters, 5 predict-output snippets, 45 lesson blocks; JavaScript — 9 / 9 / 3 / 24; TypeScript — 8 / 8 / 1 / 14 plus 15 "shown as correct code has no type errors" checks; 10 schema rules).
- VS Code integration: **9 tests**, 5 consecutive green runs after the Windows EPERM fix (0.7.0 adds a multi-file Broken System mission that is repaired through unsaved editor documents — the run must save every file; 0.5.0: the test-writing test also completes onboarding and checks that the host settles Weekly Ops; 0.4.0 adds a test-writing mission against real mutants followed by a Speed Run with file reset and a recorded best time; plus activation, commands, panel, mission file, real Python run with XP idempotency and persistence, real JavaScript run, real TypeScript run with the lazily loaded compiler bundle, VS Code built-in Node runtime). The test profile's CODE//ASCEND storage is wiped before every run (`.vscode-test.mjs`).

## 3. Rules

- No faked test results anywhere — the harness result is the only source for pass/fail.
- A content change is not done until `npm run test:content` passes.
- Bugs get a regression test first.
- Timing-based tests use generous thresholds (≥ 10× headroom) to avoid flakiness.
- Unit tests never touch the real user profile; storage tests use temp directories.

## 4. Manual QA checklist (per release)

- [ ] Fresh install: intro plays, can be skipped with `Esc`, onboarding creates profile, path summary appears.
- [ ] Reduced motion on: no animation, intro lines appear instantly.
- [ ] Lesson: run a code block, answer a check wrong then right, complete lesson → XP once.
- [ ] Challenge: open → file in editor, ▶ button visible, run failing → diagnostics, hint tiers, solve → reward, re-run → no extra XP.
- [ ] Predict-output: wrong + right answers, real execution output shown.
- [ ] Boss: HP decreases with real passing tests, stage clear, victory, analysis.
- [ ] Project: milestones unlock sequentially; export to a folder, then run `npm test` / `python -m unittest` there; exporting again asks before replacing.
- [ ] Capstone: tier banner shown, at most one hint, no *reveal solution*.
- [ ] Skill tree: mouse zoom/pan, keyboard navigation, states correct.
- [ ] Restricted Mode: execution disabled with explanation; lessons still work.
- [ ] No Python: clear guidance, recheck works after install.
- [ ] Export → Delete → Import restores progress.
- [ ] Minimal Professional theme in a light VS Code theme and in High Contrast.
