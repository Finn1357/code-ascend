# Contributing to CODE//ASCEND

Thank you for helping. CODE//ASCEND is a VS Code extension that teaches programming with real code, real tests and honest progress. The repository is currently private; this guide applies to everyone working on it and to future public contributions.

> **License:** not chosen yet (`UNLICENSED`). Until it is, contributions cannot be accepted from outside the project — see [docs/LICENSE_DECISION.md](docs/LICENSE_DECISION.md).

## Setup

```bash
npm install
npm run build
npm run check        # typecheck + ESLint + token lint + format check + all tests
```

Python ≥ 3.9 is needed for the Python tests (they are skipped with a message otherwise); Node is needed anyway. Press **F5** in VS Code to start an Extension Development Host. `npm run preview` shows the webview in a browser with the real core engines.

## Ground rules

Read [CLAUDE.md](CLAUDE.md) (working rules), [ARCHITECTURE.md](ARCHITECTURE.md) and the [ADRs](docs/adr/README.md) before structural changes. The essentials:

- **Layering:** `src/core` is pure TypeScript and never imports `vscode`; `src/extension` is a thin adapter without game rules; `src/webview` has no Node APIs. Enforced by ESLint and `test/unit/architecture.test.ts`.
- **Never fake** test results, XP or data. Unfinished features are labelled as future work.
- **XP** only through `ledger.grant(key, …)` with a unique, deterministic key. Competence is not XP.
- **Webview messages** are validated in `src/shared/protocol.ts` — add the schema with the message.
- **No** `innerHTML` / `dangerouslySetInnerHTML`; the CSP stays strict.
- **Accessibility:** keyboard reachable, visible focus, reduced motion respected, colour never the only signal.
- **UI strings** through `t()` in English and German.

## Content

Content lives in `content/packs/<pack>/` and follows [CONTENT_SCHEMA.md](CONTENT_SCHEMA.md). Every content change needs `npm run test:content`: reference solutions pass, starters fail, predicted outputs and lesson outputs match real execution. New missions go on **new leaf nodes** of the skill tree. Ideas: [CONTENT_BACKLOG.md](CONTENT_BACKLOG.md).

## Pull requests

- One topic per change; tests for behaviour changes (bugs get a regression test first).
- `npm run check` green; `npm run test:integration` for extension-host changes.
- Update the docs the change affects (CHANGELOG entry for user-visible changes, ROADMAP status, PROJECT_STATUS change log).
- Code style: TypeScript strict, ES modules, 2-space indent, single quotes, LF (`.editorconfig`, `npm run lint:format`).

## Reporting problems

Bugs and questions: see [SUPPORT.md](SUPPORT.md). Security issues: privately, see [SECURITY.md](SECURITY.md) §7. Behaviour: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
