# CODE//ASCEND — Technical debt

Last updated: 2026-11-29 · 0.8.0. Known shortcuts and gaps, with their cost and the planned fix. Remove an entry when it is fixed (and note the fix in the changelog).

| # | Area | Debt | Cost / risk | Planned fix |
|---|---|---|---|---|
| 1 | Extension host | `src/extension/appController.ts` (819 lines) routes every message and contains feature logic (export, predict verification, trials) | Hard to review; merge conflicts | Split into feature handlers (missions, review, export, data portability) behind the same router |
| 2 | View models | `src/core/state/views.ts` (568 lines), `src/webview/views/ChallengeView.tsx` (757 lines) | Same | Split by view; move per-type sections (review, test writing, project) into their own components |
| 3 | Integration tests | 12 `as unknown as` casts reach into private controller state (`registry`, `lastResults`, `workspace`) | Refactors break tests silently at the type level | A small typed test API on `CodeAscendApi` (read-only) |
| 4 | Localisation | Achievements, NEXUS lines, XP reasons, mode blockers and theme descriptions come from the core in English | German UI shows English sentences | i18n keys from the core, texts in `strings.ts` (v0.10.0) |
| 5 | ES modules | Converted to CommonJS: no live bindings; `import.meta`, dynamic `import()`, top-level `await` rejected | Rare patterns fail with a hint instead of working | Acceptable for learning projects; revisit if vm modules become stable in Node |
| 6 | Diagnostics | Type errors in a sibling file appear in the results (file + line) but CODE//ASCEND's squiggles only on the main file | Learner must open the file named in the message (VS Code's own TS service marks it, too) | Attach diagnostics to every mission file |
| 7 | Platforms | macOS/Linux (process-group kill, `resource` limits) and the Docker sandbox never ran live | Unknown bugs on other platforms | Run `.github/workflows/ci.yml` (manual) on all three OS; Docker check on a machine with a daemon |
| 8 | Dev dependencies | `npm audit`: 9 findings in dev-only tooling (`@vscode/test-cli` → `mocha` → `serialize-javascript` high; `glob`, `minimatch`, `diff`; `@vscode/vsce` → `minimatch`). Production: 0 | Developer machines only; not in the VSIX | Update when upstream releases fixes; re-check before every release |
| 9 | UI tests | Visual QA is manual (browser preview + screenshots); no automated UI suite | Regressions in views are found late | Screenshot script in the repo, later Playwright component tests |
| 10 | Docs | Markdownlint warnings (MD022/MD031/MD032/MD040) in older documents | Cosmetic | Fix while touching the files |
| 11 | Exported TypeScript tests | `*.test.ts` in an export is excluded from `npm run typecheck` (generated JSON literals are not always typed precisely) | The test file is checked at run time only | Generate typed fixtures (`satisfies`) per argument |
| 12 | Content | Tiers *semi-guided* and *independent* have no project yet | The rules are tested with synthetic data only | [CONTENT_BACKLOG.md](CONTENT_BACKLOG.md), v0.9.0 |

## Fixed in 0.8.0

- `sameAnswer` existed three times (review, game service, controller) — now one exported function in `src/core/challenges/review.ts`; the controller copy was dead code.
- Dead module state in `src/extension/extension.ts`, an unstable `useMemo` dependency in the skill tree layout, a `this` alias in the Node harness — found by the new ESLint setup.
