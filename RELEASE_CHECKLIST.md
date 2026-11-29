# CODE//ASCEND — Release checklist

Use for every version. Nothing is published automatically: publishing to the Marketplace (or making the repository public) needs the owner's explicit go.

## 1. Version and notes

- [ ] `package.json` `version` bumped (semver; pre-1.0: minor = milestone, patch = fixes).
- [ ] `CHANGELOG.md`: the new version is the **top** entry, dated, written for users (what changed, honest limitations). The release guard (`scripts/check-release.mjs`) refuses to package otherwise.
- [ ] `ROADMAP.md`, `PROJECT_STATUS.md`, `TESTING.md` (numbers), `README.md` ("New in …", install file name) updated.
- [ ] New decisions recorded as an ADR in `docs/adr/` and listed in its README.

## 2. Verification (all must pass — never mark a check as passed that did not run)

- [ ] `npm run check` — typecheck, ESLint, token lint, format check, all Vitest tests (unit, execution, content, export).
- [ ] `npm run test:integration` — VS Code integration tests (Windows; plus CI on Linux/macOS when it was started).
- [ ] Content: `npm run test:content` passes (included in `npm test`); new missions sit on new leaf nodes.
- [ ] Manual QA from [TESTING.md §4](TESTING.md) for the areas the release touched.
- [ ] `npm audit --omit=dev` shows 0 vulnerabilities; dev-only findings reviewed ([TECHNICAL_DEBT.md](TECHNICAL_DEBT.md)).
- [ ] No secrets in the diff (`git diff --cached` reviewed; no `.env`, keys, tokens, personal data).

## 3. Package

- [ ] `npm run package` → `code-ascend-<version>.vsix`. Never overwrite an existing VSIX of a released version (`ASCEND_REPACKAGE=1` only for a build that was never released).
- [ ] Inspect the VSIX: `npx vsce ls --no-dependencies` — contains `dist/`, `content/`, `runtime/`, `media/`; no tests, sources maps only if intended, no `.vscode-test`, no saves.
- [ ] File name, `version` inside the package and content agree.

## 4. Version control

- [ ] Commit on `main` with the milestone summary.
- [ ] Tag `v<version>` on that commit. **Never move or overwrite an existing tag.**
- [ ] Push commit and tag (the repository is private until the owner decides otherwise).

## 5. Marketplace (only after the owner's go)

- [ ] License chosen ([docs/LICENSE_DECISION.md](docs/LICENSE_DECISION.md)); `license` in `package.json`; `LICENSE` file; `--skip-license` removed from the package script.
- [ ] Publisher created and set in `package.json`; `repository`, `bugs`, `homepage` set to the public repository.
- [ ] Marketplace assets: icon (128×128 PNG exists in `media/`), gallery banner colour, screenshots/GIFs of the Command Center, a mission run, the skill tree.
- [ ] README reviewed for the Marketplace page (relative links resolve against the public repository).
- [ ] `SECURITY.md` / `SUPPORT.md` / `CODE_OF_CONDUCT.md` name a real contact.
- [ ] `vsce publish` by the owner (or a CI job the owner enabled).
