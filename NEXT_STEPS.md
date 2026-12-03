# CODE//ASCEND — Next steps

Last updated: 2026-12-03 · after **0.9.0 "Knowledge Expansion"**, Phase 4 (Java) in progress; three new verified modules on `main` (unreleased). The prioritised plan for the next sessions; [PROJECT_STATUS.md](PROJECT_STATUS.md) holds the detailed working memory, [ROADMAP.md](ROADMAP.md) the public phase plan.

## Where the project stands

- **Version 0.9.0** — content: **41 lessons, 100 missions, 5 projects** (guided, semi-guided, independent, two capstones), three courses.
- **On `main`, not released (2026-12-03):** Python *Data Files*, JavaScript *Object Lab*, TypeScript *Typed Classes* → **47 lessons, 113 missions**, all verified by real runs (`npm run check`: 651 passed, 13 skipped). Java course draft grown to 6 modules / 10 lessons / 23 missions (unverified). Official toolchain downloads: [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md).
- New in 0.9.0: lesson building blocks (syntax breakdown, common mistakes, experiments with real execution, tables), operation chains (*Operation Blackout*), the first semi-guided and independent projects, modules lessons for JS/TS, a TypeScript detective case, quick sessions and capabilities in the Command Center, live ES module bindings, security hardening.

## Tests actually run for 0.9.0 (Windows 11, Node 24.18, Python 3.14)

- `npm run check`: typecheck, ESLint (0 problems), token lint, format check, **605 Vitest tests passed, 1 skipped** (the symlink regression test — creating symlinks on this Windows machine needs developer mode; it runs on Linux/macOS), of which 347 are content checks with real execution
- `npm run test:integration`: **11** VS Code integration tests passed (new: an edited lesson block runs through the host and is not compared with the expected output)
- Visual QA in the browser preview (headless Edge): Command Center (quick session, capabilities; EN/DE; 420 px without horizontal scroll), path with *Operation Blackout*, a chain mission header, lesson with breakdown (mouse + keyboard focus), table, mistake callout, experiment editor; no console errors
- **Not run:** the CI workflow (manual start, owner's decision), macOS/Linux, Python 3.9, Docker sandbox

## Phase 4 — Java (current priority, owner's request 2026-12-01)

NEXUS is postponed (confirmed by the owner again on 2026-12-03: the AI assistant with API access is not needed for now); languages come first, Java leading. Design: [ADR 0014](docs/adr/0014-java-as-a-fourth-language.md).

**Done (unreleased):** JDK 17+ detection, the trusted harness `runtime/java/AscendHarness.java` (now with `Locale.ROOT`), executor, sandbox, previews, settings, Docker image; the course draft in `content/drafts/java-core` — **6 modules, 10 lessons, 23 missions** incl. the boss *The Iron Colossus*; `npm run drafts:fill` / `drafts:test`. Unit tests without a JDK pass; the draft loads without content issues.

**Blocked:** the harness has **never been executed** — there is no JDK on the development machine, and running a downloaded portable JDK was not permitted in the session. One of these unblocks it:

1. Install a JDK 17+ (for example `winget install EclipseAdoptium.Temurin.25.JDK`, see [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md)), or set `ASCEND_JAVA` to an existing JDK's `java` executable;
2. allow the already downloaded, SHA-256-verified Temurin 21 (portable, in the session scratchpad — nothing installed system-wide);
3. start the CI workflow manually (GitHub's Ubuntu runners include a JDK; uses Actions minutes).

**Then, in this order:**

1. Run `test/unit/execution/javaHarness.test.ts` (11 tests) and fix what a real JDK reveals.
2. `npm run drafts:fill` (outputs from real runs), review the diff, `npm run drafts:test` (every solution passes, every starter fails), fix the content; then move the draft to `content/packs/java-core` and update `test/unit/java.test.ts`.
3. An integration test with a real Java run through the host; visual check of a Java mission; onboarding offers Java.
4. Release together with the new Python/JS/TS modules (version chosen at release time).
5. Then: interfaces & generics, streams, a guided Java project, mutation mode and project export for Java, then the next language (toolchains: [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md)).

## Decisions waiting for the owner

| Decision | Why it blocks | Prepared in |
|---|---|---|
| **JDK for verifying Java** (install one, allow the portable one, or a manual CI run) | Java cannot be released unverified | [ADR 0014](docs/adr/0014-java-as-a-fourth-language.md) |
| **License** | Marketplace publishing, public repository, contributions | [docs/LICENSE_DECISION.md](docs/LICENSE_DECISION.md) |
| **Run the CI workflow once** (manual) and decide on automatic triggers | First real macOS/Linux/Python 3.9 results; automatic runs use Actions minutes (macOS 10×) | `.github/workflows/ci.yml` |
| **Publisher ID, public repository** | `vsce publish`, `repository` field, README links | [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) |
| **Contact** for the code of conduct and security reports | Needed before the repository goes public | [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [SUPPORT.md](SUPPORT.md) |
| **Lockfile regeneration** for the dev-only audit findings | Changes every transitive dev version at once | [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) #8 |
| **NEXUS providers** for Phase 3 (which, which models) | Model names and endpoints must come from the providers' current docs, never invented | [ARCHITECTURE.md §8](ARCHITECTURE.md) |

## Developer Codex & localisation (after Java)

Design: [ADR 0013](docs/adr/0013-developer-codex-and-content-localisation.md) (proposed).

1. **Codex content model:** `codex/*.md` per pack (lesson Markdown, verified like lessons), concept ids, `aliases`, `related`; loader + registry with reverse links.
2. **Codex view:** search (local index), entry view with breakdowns and runnable examples, back links to lessons and missions; open an entry from a breakdown part and from "explain this error".
3. **First entries:** every breakdown of the 0.9.0 lessons becomes a codex entry (format specs, import/export, destructuring, closures, `never`, Result types, `??`).
4. **Localisation:** overlay loader (`*.de.md`, `challenge.de.json` with text fields only), structural checks in `test:content`, explicit ids where overlays address blocks; German overlays for the first two modules of each course; core texts (achievements, NEXUS, XP reasons) via i18n keys.
5. Visual check of long German texts at 420 px.

## Then

- **Content (CONTENT_BACKLOG P1):** Python testing basics, own modules & `__main__`; a second operation chain in JS or TS. (Done 2026-12-03: files/JSON/CSV, JavaScript JSON & classes & a `complete-code` mission, TypeScript classes & intersection types.)
- **NEXUS foundation (postponed by the owner):** provider interface, SecretStorage, opt-in, nothing paid automatically, only the current mission is sent, AI output treated as untrusted.
- **Quality:** split `appController.ts` (TECHNICAL_DEBT #1), typed test API (#3), screenshot script in the repo (#9).
