# CODE//ASCEND — Architecture

This document describes the long-term architecture and the parts that exist today. Decisions are recorded as ADRs in [docs/adr](docs/adr). The implementation status lives in [ROADMAP.md](ROADMAP.md).

## 1. Big picture

```
┌──────────────────────────── VS Code ────────────────────────────┐
│                                                                  │
│  ┌──────────── Extension Host (Node) ─────────────┐              │
│  │  src/extension   ← only layer that imports 'vscode'           │
│  │   ├─ extension.ts      activation, DI container               │
│  │   ├─ AppController     message router / use-case orchestration│
│  │   ├─ panels            Command Center panel + sidebar view    │
│  │   ├─ ChallengeWorkspace  materialises files, opens editors    │
│  │   ├─ diagnostics, status bar, commands, data portability      │
│  │   └─ settings / workspace trust gate                          │
│  │                                                               │
│  │  src/core        ← pure TypeScript domain logic (no vscode)   │
│  │   ├─ content     schemas (zod), lesson parser, pack loader    │
│  │   ├─ progression XP ledger, levels, ranks, skill points       │
│  │   ├─ achievements rule engine                                 │
│  │   ├─ skilltree   node state derivation                        │
│  │   ├─ learning    competence model, spaced repetition,         │
│  │   │              recommendations, daily pick                  │
│  │   ├─ challenges  run evaluation, boss/project stages, hints   │
│  │   ├─ execution   runtime detection, process & docker runners, │
│  │   │              python test executor                         │
│  │   ├─ game        GameService — applies events to SaveData     │
│  │   ├─ storage     SaveData schema, migrations, file store      │
│  │   ├─ nexus       scripted companion lines (5 personalities)   │
│  │   ├─ themes      theme catalogue + unlock rules               │
│  │   └─ state       AppState view-model builder                  │
│  └───────────────────────────────────────────────┘              │
│              ▲  postMessage (zod-validated protocol)  │           │
│              │                                        ▼           │
│  ┌──────────── Webview (React 19, sandboxed iframe) ──────────┐  │
│  │  src/webview  design system, views, i18n, sound, router     │  │
│  └─────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  runtime/python/ascend_harness.py   ← trusted test harness       │
│  content/packs/*                    ← declarative learning data  │
└──────────────────────────────────────────────────────────────────┘
```

### Layering rules (enforced by `test/unit/architecture.test.ts`)

1. `src/core/**` never imports `vscode`, React or anything from `src/extension` / `src/webview`.
2. `src/shared/**` contains only types and zod schemas used by both host and webview. No Node APIs. It may import zod-free constants and types from `src/core` (e.g. `core/storage/constants.ts`).
3. `src/webview/**` never imports Node APIs or `src/core/execution`. It may import pure modules from `src/core` that are environment-agnostic (e.g. level math) and everything from `src/shared`.
4. `src/extension/**` is thin: it adapts VS Code APIs to core services and owns no game rules.

The host is the **single source of truth**. The webview is a projection of `AppState` plus on-demand detail payloads; it never mutates game state directly.

## 2. Module responsibilities

| Module (prompt name) | Location | Responsibility |
|---|---|---|
| Extension Core | `src/extension/extension.ts`, `container.ts` | Activation, composition root (manual DI), command registration, disposal |
| Webview UI | `src/webview` | All rendering, animation, keyboard navigation, i18n of UI chrome |
| Content Engine | `src/core/content` | Pack discovery, schema validation, lesson Markdown parsing, `ContentRegistry` lookups |
| Learning Engine | `src/core/learning` | Competence model, spaced repetition (Leitner), comeback detection |
| Mission / Challenge Engine | `src/core/challenges` | Turns raw harness output into an `Evaluation` (pass/fail, stages, boss HP, bonus objectives, mutation checks); grades code reviews (`review.ts`) |
| Project tiers | `src/core/challenges/tiers.ts` | Rules per tier (hints, reveal, hidden share, milestones, XP factor) and their content contract ([ADR 0011](docs/adr/0011-modules-typescript-projects-and-tiers.md)) |
| Modules & projects | `src/core/analysis/modules.ts`, `src/core/execution/missionFiles.ts` | Line-preserving ES module → CommonJS conversion; prepared copies of a mission in a private temp folder |
| Lesson building blocks | `src/core/content/lessonParser.ts` (`:::breakdown` → parts + segments, `:::mistake`, `:::try`), `src/webview/markdownBlocks.ts` (tables), `LessonView.tsx` (breakdown, experiments) | [ADR 0012](docs/adr/0012-lesson-blocks-operations-live-bindings.md) |
| Operation chains | `ModuleSchema.operation`, `operationView`/`operationStep` in `src/core/state/views.ts`, achievement *Lights On* | Framing and progress on top of modules |
| Sessions & capabilities | `src/core/learning/sessions.ts` | Quick-session suggestions per rough time budget; latest competence levels as capabilities |
| Project export | `src/core/export/standalone.ts` | Pure generator of a standalone project: the learner's files, tests generated from the mission's checks (unittest / node:test), package.json / tsconfig.json, README |
| Modes | `src/core/modes/modes.ts` | Trial eligibility (Speed Run / Nightmare), mode collections, planned modes ([ADR 0009](docs/adr/0009-modes-and-new-mission-types.md)) |
| Skill Tree Engine | `src/core/skilltree` | Derives `Locked/Available/InProgress/Completed/Mastered` from content + save data |
| Execution Engine | `src/core/execution` | Runtime detection, sandboxed process spawning, timeouts, output caps, cancellation, Docker runner |
| Testing Engine | `runtime/python/ascend_harness.py`, `runtime/node/ascend_harness.cjs`, `src/core/execution/*Executor.ts`, `src/core/analysis/javascript.ts` | Declarative test cases (same format for every language), AST quality checks, structured JSON results |
| Gamification / Progression Engine | `src/core/progression` | Idempotent XP ledger, level curve, ranks with competence gates, skill points |
| Recommendation Engine | `src/core/learning/recommendations.ts` | Next objective + reasons, adaptive alternatives (incl. specialisation focus), daily challenge |
| Weekly Ops | `src/core/learning/weekly.ts` | ISO weeks, deterministic objective picks, progress derived from timestamps, settlement via `GameService.settleWeekly()` ([ADR 0010](docs/adr/0010-weekly-ops-and-specializations.md)) |
| Specialisations | `src/core/skilltree/specializations.ts` | Focus areas per skill tree: progress by competence, next focus item |
| Statistics | `src/core/stats/insights.ts` | Active-time estimate (gap rule, recorded in every transaction), level-up history, derived insights for the statistics page |
| Achievement Engine | `src/core/achievements` | Declarative rules evaluated after every state change; filters unachievable ones |
| AI Provider System | *Phase 3* — interface sketched in §8 | Optional providers (Anthropic, OpenAI, Ollama, compatible) |
| Profile System | `src/core/profile` | Profile + preferences model, personalised path generation |
| Storage Layer | `src/core/storage` | Versioned `SaveData` (zod), migrations, atomic JSON file store, import/export |
| Theme System | `src/core/themes` + `src/webview/design/themes.css` | Theme catalogue, unlock rules, CSS token sets |
| Internationalization | `src/webview/i18n` | UI strings (en, de). Content carries `locale`; localized content is a later phase |
| Security Layer | `src/extension/trust.ts`, execution runners, CSP in `panels/html.ts`, protocol validation | See [SECURITY.md](SECURITY.md) |

## 3. Key flows

### 3.1 Activation
`onStartupFinished` → create container (storage, content registry is **lazy**), register commands, status bar item (`Lv 7 · Code Hunter`), sidebar webview provider, panel serializer. Content packs are loaded on first need (panel open), keeping activation cheap.

### 3.2 Opening a mission (code challenge)
1. Webview sends `challenge.open {id}`.
2. `ChallengeWorkspace` creates `globalStorage/workspaces/<pack>/<challenge>/solution.py` from the starter **only if it does not exist** (previous work is preserved).
3. The file opens in editor column 1, the panel moves to column 2. A context key `codeAscend.isChallengeFile` enables the editor-title ▶ button and `Ctrl+Alt+Enter`.

### 3.3 Running tests
```
webview ──challenge.runTests──▶ AppController
  ├─ TrustGate: workspace trusted? runtime available?
  ├─ save dirty editor
  ├─ PythonExecutor.runTests(spec)   spec = tests (visible + hidden) + quality rules
  │    └─ ProcessRunner (local or docker) → python -I -X utf8 ascend_harness.py --spec … --out …
  ├─ ChallengeEvaluator.evaluate(challenge, harnessResult) → Evaluation
  ├─ GameService.recordRun(evaluation) → RewardSummary (XP lines, level-up, achievements, competence deltas)
  ├─ StorageLayer.save()  (atomic)
  ├─ Diagnostics: map error line → squiggle in solution.py
  └─ postMessage: test.result (hidden-test details stripped) + reward + state
```

### 3.4 Predict-the-output / quiz
Answers are checked by the host against content. For predict-the-output the host additionally **executes the snippet for real** and shows the actual output; content tests guarantee the stored expected output equals real execution.

### 3.4a Code review, detective, test writing, trials (0.4.0)
Reviews are graded in the host against content findings; their proof tests and detective evidence are verified by `test:content` with real execution. Test-writing missions run the harness in `mutation` mode: the learner's tests against the reference and every mutant (mutant sources live only in the private run folder). Trials (`activeTrial` in the save) reset the mission file, switch hints/reveal off and — for Nightmare — run the evaluation through `concealForNightmare` before anything reaches the webview or the editor diagnostics.

### 3.4b Project export (0.8.0)
`project.export` → the host saves dirty mission files, reads them, asks the lazily loaded TypeScript tools to erase the main file when needed (to find its exports) and calls `buildStandaloneProject` (pure, `core/export`). The host only writes the returned files into `<chosen folder>/code-ascend-<project>` (confirmation if it exists) and records the export in the save. Generated tests reproduce the harness comparison rules so the verdict matches the game; `test/unit/export/standalone.test.ts` runs them with the real runners.

### 3.5 Rewards are idempotent
Every XP grant has a unique key (`solve:python-core:signal-lost`, `solo:…`, `bonus:…:no-loops`, `lesson:…`, `review:2026-11-28`, `daily:2026-11-28`). Granting an existing key is a no-op. This makes XP non-farmable by construction and lets us audit every point.

## 4. Data model (abridged)

```ts
SaveData v1 {
  schemaVersion: 1
  profile: Profile | null            // callsign, experience, goals, intensity, interests, uiLanguage
  preferences: Preferences           // theme, storyMode, nexus, sound, reducedMotion, showStreak, introSeen
  path: { packId, skippedModules[] } // personalised path
  ledger: XpEntry[]                  // { key, amount, reason, at } — source of truth for XP
  lessons: Record<id, LessonProgress>
  challenges: Record<id, ChallengeProgress>  // attempts, hintsUsed, revealed, solvedAt, solo, stages, bonuses, answers
  competence: Record<skillId, SkillCompetence> // level 0–5, evidence, Leitner box, nextReviewAt
  achievements: Record<id, isoDate>
  unlocks: { themes[], spentSkillPoints }
  stats: { runs, successfulRuns, testsPassed: string[], bugsFixed, soloSolves, hintsUsed, reviewsDone, … }
  bests: { longestSoloChain, currentSoloChain, fastestBossMs, hardestSoloDifficulty }
  activity: { days: string[] (YYYY-MM-DD, capped), lastActiveAt, firstSeenAt }
  portfolio: PortfolioEntry[]
  easterEggs: string[]
}
```
Levels, ranks, skill points and skill-node states are **derived**, never stored, so balancing changes never corrupt saves.

## 5. Content packs

Declarative JSON + Markdown + source files under `content/packs/<pack>/`. See [CONTENT_SCHEMA.md](CONTENT_SCHEMA.md). Loaded through an `FsLike` abstraction so the same loader works in tests, in the extension and (Phase 4) for imported packs. Content IDs are qualified by pack (`python-core:signal-lost`); skill IDs are global so trees can share skills (`core.debugging`).

## 6. Execution architecture

```ts
interface ProcessRunner { run(req: ExecRequest, signal?: AbortSignal): Promise<ExecResult> }
  LocalProcessRunner   spawn(shell:false), minimal env, cwd = sandbox dir, timeout → kill tree, output cap

abstract class HarnessExecutor implements CodeExecutor      // core/execution/harnessExecutor.ts
  runTests(runtime, spec) / runProgram(runtime, file, stdin) // spec file → local process or `docker run …` → result JSON
  PythonExecutor  python -I -B -X utf8 runtime/python/ascend_harness.py
  NodeExecutor    node --max-old-space-size=512 runtime/node/ascend_harness.cjs
                  + host-side static checks first (core/analysis/javascript.ts, acorn): syntax, quality rules, bonus
  TypeScriptExecutor  strict type check + erasure in the host (core/analysis/typescript.ts → lazily loaded
                  dist/ts/ts-tools.js), then the erased JS runs on the Node harness (ADR 0008)
                  since 0.8.0: all .ts files of the mission checked as one program (virtual /mission/ dir,
                  Node type-stripping rules), each erased + module-converted, run from a temp folder (ADR 0011)
  ES modules      JS/TS files with import/export → toCommonJs (core/analysis/modules.ts, line-preserving; since 0.9.0
                  live bindings via scope-aware rewrites, getters for exports, an export manifest on line 1)
                  → withPreparedMission (core/execution/missionFiles.ts) → harness require (mission folder only)

  JavaExecutor    java -Xmx512m … runtime/java/AscendHarness.java  (single-file source mode; the harness compiles all
                  mission .java files in memory and runs tests by reflection — ADR 0014, not yet executed)

createExecutor(language, options)                           // core/execution/executors.ts
detectPython(runner, configured)                            // setting → py -3 → python3 → python
detectNode(runner, configured, embedded)                    // setting → node → VS Code's runtime (ELECTRON_RUN_AS_NODE=1)
detectJava(runner, configured, javaHome)                    // setting → java → $JAVA_HOME/bin/java; JDK ≥ 17 with jdk.compiler
```

Languages are listed in `core/content/languages.ts` (zod-free, shared with the webview). Every content item carries the `language` of its pack; the extension picks runtime, executor, file extension and sandbox from it. `RuntimeService` keeps one detection state per language. See [ADR 0007](docs/adr/0007-polyglot-runtime.md).

## 7. Webview architecture

- Vite builds `src/webview` to `dist/webview/assets/{index.js,index.css}` + fonts. The host injects them with a strict CSP and a per-load nonce.
- State: a small store (`useSyncExternalStore`) fed by `state` messages; detail payloads are requested per view and cached.
- Routing: internal route state persisted with `vscode.setState` so reloads restore the view.
- Same bundle serves the **panel** (full Command Center) and the **sidebar** (compact mode via `data-mode`).
- Design system: CSS custom-property tokens per theme, components in `src/webview/design`. See [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## 8. AI Provider System (Phase 3 design)

```ts
interface AIProvider {
  id: 'anthropic' | 'openai' | 'ollama' | 'openai-compatible'
  complete(req: { system: string; messages: ChatMessage[]; maxTokens: number }, signal): AsyncIterable<string>
}
```
- Keys via `context.secrets` (SecretStorage) only; never in settings or save data.
- Opt-in per provider, visible "data leaves your machine" notice for remote providers.
- NEXUS pedagogy policy layer sits above providers: Socratic first, tiered hints, no full solutions by default.
- The extension stays fully functional with no provider configured (Phase 1 ships scripted NEXUS only).

## 9. Build & packaging

| Artifact | Tool | Output |
|---|---|---|
| Extension host bundle | esbuild (`scripts/build.mjs`) | `dist/extension.js` (CJS, Node target, `vscode` external) |
| Webview bundle | Vite + @vitejs/plugin-react | `dist/webview/assets/*` |
| VSIX | @vscode/vsce | `code-ascend-<version>.vsix` (includes `content/`, `runtime/`, `dist/`, `media/`) |

## 10. Extensibility seams

- **New language**: content pack + `LanguageRuntime` + harness for that language.
- **New challenge type**: schema variant in `core/content/schema.ts`, evaluator branch, webview view.
- **New achievement**: entry in `core/achievements/definitions.ts` (Phase 4: pack-defined achievements limited to declarative conditions).
- **New theme**: token block in `themes.css` + catalogue entry + optional unlock rule.
- **Community platform**: packs are self-contained, versioned and validated, so a future registry only needs to distribute them; nothing in the core assumes a server.
