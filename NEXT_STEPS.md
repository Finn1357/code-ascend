# CODE//ASCEND — Next steps

Last updated: 2026-11-29 · after 0.8.0. The prioritised plan for the next sessions; [PROJECT_STATUS.md](PROJECT_STATUS.md) holds the detailed working memory, [ROADMAP.md](ROADMAP.md) the public phase plan.

## Decisions waiting for the owner

| Decision | Why it blocks | Prepared in |
|---|---|---|
| **License** | Marketplace publishing, public repository, contributions | [docs/LICENSE_DECISION.md](docs/LICENSE_DECISION.md) |
| **CI triggers** (push / pull request) | Automatic runs use Actions minutes of the private repository (macOS runners count 10×) | `.github/workflows/ci.yml` — currently manual start only |
| **Publisher ID + public repository** | `vsce publish`, `repository` field, README links | [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) |
| **Enforcement contact** for the code of conduct and security reports | Needed before the repository goes public | [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [SUPPORT.md](SUPPORT.md) |
| **NEXUS provider list** for Phase 3 (which providers, which models) | Model names and endpoints must be taken from the providers' current documentation at implementation time, never invented | [ARCHITECTURE.md §8](ARCHITECTURE.md) |

## v0.9.0 — Content expansion

1. **Semi-guided project** (Python, new leaf node after *Neon Market*): ≥ 40 % hidden tests, two hints, milestones with visible tests — e.g. a CSV report tool. Proves the tier end-to-end.
2. **Independent project** (JavaScript or TypeScript): specification only, comment-only starter, ≥ 60 % hidden tests.
3. **Field Ops**: a TypeScript Debugging Detective case, a second Code Review per course, a Python Broken System with classes.
4. **Lessons**: modules/imports (JS/TS — the capstones use them without a lesson yet), `Result` types and validation (TS), testing basics (all three courses).
5. Content rule: new missions only on **new leaf nodes** (existing saves must not get re-locked).

## v0.10.0 — Developer Codex & localisation

1. **Developer Codex**: short reference entries (concept, example, common error, link to the lesson) opened from lessons, hints and error messages; data in packs, validated like lessons.
2. **German course content**: `locale` per pack exists; add a translation layer for lessons/missions (text only — tests and code stay identical), content tests run against both locales.
3. **Core texts in German**: achievements, NEXUS lines, XP reasons, mode blockers (still English in the German UI).

## v0.11.0 — NEXUS (Phase 3 foundation)

- `AIProvider` interface; keys only in `SecretStorage`, never in settings, logs, saves or the VSIX.
- Opt-in per provider with a visible "data leaves your machine" notice; nothing paid is ever enabled automatically.
- Only the current mission file and its result are sent — never the workspace.
- AI output is untrusted input: rendered as text, never executed; AI-generated exercises must pass the harness with a reference solution first.
- Everything keeps working without a provider (scripted NEXUS stays the default).

## Ongoing quality work

- Run the CI workflow once on all three operating systems (manual start) and record the result — macOS/Linux and Docker are still unverified.
- Screenshot script into the repository (`playwright-core`), visual check of the sidebar, Nightmare results and test-writing results.
- Split `appController.ts` (819 lines) by feature; see [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md).
