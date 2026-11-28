# CLAUDE.md — working on CODE//ASCEND

VS Code extension: a developer RPG for learning to program.

## Start here — every session
1. **Read [PROJECT_STATUS.md](PROJECT_STATUS.md) first.** It is the project's working memory: current status, code map, content map, prioritised open items, environment pitfalls and a change log. Open only the files the task needs instead of re-reading the codebase.
2. **After every change to the project, update PROJECT_STATUS.md** before finishing: short status (tests/build/package), tick or add open items, add a dated line to the change log. Keep [ROADMAP.md](ROADMAP.md) (public phase plan) consistent with it.
3. Read [ARCHITECTURE.md](ARCHITECTURE.md) before structural changes.

## Commands
- `npm install` — deps
- `npm run build` — esbuild (host) + Vite (webview) → `dist/`
- `npm run watch` — rebuild host + webview on change
- `npm test` — Vitest (unit, execution, content; Python tests skip if no Python)
- `npm run typecheck` — must pass before finishing any task
- `npm run test:integration` — VS Code integration tests
- `npm run package` — VSIX
- `npm run preview` — webview in a browser with fixture state (dev only)
- Debug: F5 → "Run Extension"

## Layering (enforced by `test/unit/architecture.test.ts`)
- `src/core` — pure TS, **never** import `vscode`. All game rules live here.
- `src/shared` — protocol + view-model types/zod schemas shared by host and webview.
- `src/extension` — thin VS Code adapter. No game rules.
- `src/webview` — React UI. No Node APIs. Host is the single source of truth.

## Rules
- Never fake test results, XP or data in productive views. Unfinished features are labelled as future work.
- XP only via `ledger.grant(key, …)` with a unique, deterministic key (anti-farming).
- Competence ≠ XP. Don't mix them in UI copy.
- Every incoming webview message is validated in `src/shared/protocol.ts`; add the schema when adding a message.
- Content changes require `npm run test:content` (solutions pass, starters fail, outputs verified).
- No `innerHTML` / `dangerouslySetInnerHTML` in the webview. CSP stays strict.
- Execution settings stay `machine`-scoped; execution requires Workspace Trust.
- Accessibility: keyboard reachable, visible focus, reduced motion respected, colour never the only signal.
- Update ROADMAP.md with the honest state after finishing a feature.

## Conventions
- TypeScript strict, ES modules, 2-space indent, single quotes, no default exports except React views where convenient.
- IDs: kebab-case; content ids qualified `pack:id`; skill ids `py.loops`, `core.debugging`.
- UI strings go through `t()` (`src/webview/i18n`), English + German.
