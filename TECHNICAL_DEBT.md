# CODE//ASCEND — Technical debt

Last updated: 2026-11-29 · 0.9.0. Known shortcuts and gaps, with their cost and the planned fix. Remove an entry when it is fixed (and note the fix in the changelog).

| # | Area | Debt | Cost / risk | Planned fix |
|---|---|---|---|---|
| 1 | Extension host | `src/extension/appController.ts` (830 lines) routes every message and contains feature logic (export, predict verification, trials, experiments) | Hard to review; merge conflicts | Split into feature handlers (missions, lessons, review, export, data portability) behind the same router |
| 2 | View models | `src/core/state/views.ts` (595 lines), `src/webview/views/ChallengeView.tsx` (758 lines) | Same | Split by view; per-type sections into their own components |
| 3 | Integration tests | 13 `as unknown as` casts reach into private controller state (`registry`, `lastResults`, `dispatch`, `broadcast`) | Refactors break tests silently at the type level | A small typed, read-only test API on `CodeAscendApi` |
| 4 | Localisation | Achievements, NEXUS lines, XP reasons, mode blockers, theme descriptions come from the core in English; course content is English only | German UI shows English sentences | 0.10.0: i18n keys from the core; content overlays per ADR 0013 |
| 5 | ES modules | `import.meta`, dynamic `import()` and top-level `await` are rejected (with a hint). Live bindings, cycles and missing-export errors work since 0.9.0 | Rare patterns need a workaround | Acceptable for learning projects; revisit if vm modules become stable |
| 6 | Diagnostics | Type errors in a sibling file appear in the results (file + line) but CODE//ASCEND's squiggles only on the main file | Learner must open the named file (VS Code's TS service marks it too) | Attach diagnostics to every mission file |
| 7 | Platforms | macOS/Linux (process-group kill, `resource` limits), Python 3.9 and the Docker sandbox never ran live; the symlink regression test is skipped on this Windows machine (creating symlinks needs developer mode) | Unknown bugs on other platforms | One manual run of `.github/workflows/ci.yml` (owner's decision — Actions minutes); Docker check on a machine with a daemon |
| 8 | Dev dependencies | `npm audit`: 9 findings, all development-only. `@vscode/test-cli@0.0.15` (the latest release) depends on `mocha@11.8.0`, which pulls `serialize-javascript` (high), `glob`, `minimatch`, `diff`; `@vscode/vsce` pulls `minimatch`. Production: **0**. An npm `overrides` entry for mocha 12 was tried in 0.9.0 — it needs a full lockfile regeneration (all transitive versions change), so it was reverted | Developer machines / CI only; nothing of it is in the VSIX; the vulnerable functions are not reachable from untrusted input in our use (test runner, packager) | Regenerate the lockfile deliberately in a separate change with a full test + integration run, or wait for a `@vscode/test-cli` release on mocha 12 |
| 9 | UI tests | Visual QA uses the browser preview with headless Edge screenshots (scripted, not in CI); no automated UI regression suite | View regressions are found late | Screenshot script into the repo (`scripts/screenshots.mjs`, `playwright-core` dev dependency) |
| 10 | Docs | Markdownlint warnings (MD022/MD031/MD032/MD040) in older documents | Cosmetic | Fix while touching the files |
| 11 | Exported TypeScript tests | `*.test.ts` in an export is excluded from `npm run typecheck` (generated JSON literals are not always typed precisely) | Checked at run time only | Generate typed fixtures (`satisfies`) per argument |
| 12 | Lesson block ids | Block ids are positional (`b1`, `b2`, …) — fine for transient run outputs, not stable enough for translation overlays | Inserting a block shifts later ids | ADR 0013: explicit ids where overlays address blocks; match code blocks by position + identical code |
| 14 | Java harness | `runtime/java/AscendHarness.java` has never been executed (no JDK on the development machine); its 10 tests skip | Bugs that only a real JVM reveals; no Java content can ship | Run the tests with a JDK 17+ (owner: install, allow the portable JDK, or a manual CI run) and fix what fails |
| 15 | Java start-up | Single-file source mode compiles the harness on every run (~1 s extra) | Slower test runs than Python/JS | Compile the harness once into the extension's storage and run the class file |
| 16 | Java features | No mutation mode (test-writing missions), no project export, quality rules only `require-function` / `forbid-call` / `require-call` (source scan, no parser) | Fewer mission types for Java | Mutation mode + export generator with the second Java module wave; a Java parser only if needed |
| 13 | Quick sessions | Budgets use each item's `minutes` estimate; the long slot prefers projects/bosses, otherwise the longest open item | Estimates can be off for individual learners | Learn from the learner's own solve times once there is enough data (stats already record active time) |

## Fixed in 0.9.0

- **Live bindings** in converted ES modules (was #5): imports read the exporter's current value; circular imports resolve after load; missing exports fail at the import line like Node.
- **Symlinks** could lead a mission-folder `require` outside the folder (path check only) — the loader now compares real paths.
- **Exports** now refuse non-plain file names (defence in depth; the content schema already restricts them) and warn when the known Node.js cannot run an exported TypeScript project.
- `nodeFs.readText` threw synchronously for paths outside the pack; it now rejects like every other read error.
- Export tests compared `-0` and `0` with `Object.is` while the harness uses `===` — the generated tests now normalise `-0`.

## Fixed in 0.8.0

- `sameAnswer` existed three times — now one exported function in `src/core/challenges/review.ts`.
- Dead module state in `src/extension/extension.ts`, an unstable `useMemo` dependency in the skill tree, a `this` alias in the Node harness — found by ESLint.
