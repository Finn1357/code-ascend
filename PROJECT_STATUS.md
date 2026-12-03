# CODE//ASCEND — Projektstatus & Arbeitsplan

> **Arbeitsgedächtnis des Projekts.** Diese Datei ist der Einstiegspunkt für jede neue Session: Sie sagt, was existiert, wo es liegt, was offen ist und was zuletzt geändert wurde — damit nicht jedes Mal der gesamte Code gelesen werden muss.
>
> **Regel:** Nach jeder Änderung am Projekt wird diese Datei aktualisiert (Kurzstatus, offene Punkte abhaken/ergänzen, Eintrag im Änderungsprotokoll). Der öffentliche Phasenplan steht in [ROADMAP.md](ROADMAP.md) — beide müssen zueinander passen.

**Stand:** 2026-12-03 · Version 0.9.0 „Knowledge Expansion“ (veröffentlicht) · **auf `main`, unveröffentlicht:** drei neue, echt verifizierte Module (Python *Data Files*, JavaScript *Object Lab*, TypeScript *Typed Classes*) → 47 Lektionen / 113 Missionen · **Phase 4 „Multiverse“: Java** — Engine implementiert, aber **noch nie ausgeführt** (kein JDK auf diesem Rechner), Kurs-Entwurf jetzt 6 Module / 10 Lektionen / 23 Missionen inkl. Boss in `content/drafts/java-core` · NEXUS (KI-Assistent mit API) vom Inhaber erneut zurückgestellt (2026-12-03) · nächster Schritt: Inhaber installiert ein JDK (Links: [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md)), dann `npm run drafts:fill` + `npm run drafts:test` (siehe [NEXT_STEPS.md](NEXT_STEPS.md), [ADR 0014](docs/adr/0014-java-as-a-fourth-language.md))

---

## 1. Kurzstatus

| Bereich | Stand |
|---|---|
| Build | ✅ `npm run build` (esbuild + Vite 8) |
| Typecheck | ✅ `npm run typecheck` sauber (Host/Core/Tests + Webview) |
| Statische Prüfungen | ✅ `npm run lint` (ESLint 10 + typescript-eslint, 0 Befunde), `npm run lint:tokens` (54 Tokens, 8 Themes), `npm run lint:format` (2026-12-03: 659 Dateien; 0.9.0: 564 Dateien — LF, Endzeilenumbruch, keine Tabs/Leerzeichen am Zeilenende); alles zusammen: `npm run check` |
| CI | 🟡 `.github/workflows/ci.yml` (Windows/Linux/macOS + Python 3.9, Timeouts, JUnit-Ergebnisse als Artefakt) — **nur manueller Start**, automatische Trigger = Entscheidung des Nutzers (Actions-Minuten); noch nie gelaufen |
| Tests | ✅ **2026-12-03: `npm run check` grün — 651 Vitest-Tests bestanden, 13 übersprungen** (32 Dateien; übersprungen: 11 Java-Harness-Tests ohne JDK, Symlink-Test, Entwurfs-Check `drafts:test`), davon 372 Inhaltsprüfungen mit echter Ausführung; Integrationstests nicht erneut gelaufen (keine Host-Änderung) · 2026-12-01: 614 bestanden, 11 übersprungen · 0.9.0: **605 Vitest-Tests bestanden, 1 übersprungen** (30 Dateien; übersprungen: Symlink-Regressionstest, braucht unter Windows den Entwicklermodus — läuft auf Linux/macOS), davon 347 Inhaltsprüfungen mit echter Ausführung · ✅ **11 VS-Code-Integrationstests** (neu: bearbeiteter Lektionsblock läuft echt über den Host) — beides grün am 2026-11-29 (0.9.0). Stand 0.8.0: 436 Vitest + 10 Integrationstests
| Paket | ✅ `code-ascend-0.9.0.vsix` (siehe Änderungsprotokoll). Vorher: `code-ascend-0.8.0.vsix` (1,86 MB). Release-Wächter `scripts/check-release.mjs`: Version = oberster CHANGELOG-Eintrag, vorhandene VSIX werden nie überschrieben |
| Git | ✅ Eigenes Repo, Branch `main`, Remote `origin` = **privates** GitHub-Repo `code-ascend`. Commits je Meilenstein, Tags `v0.3.0` (6a0e63e), `v0.4.0` (0cd259c), `v0.5.0` (32b9df1), `v0.6.0` (cac322b), `v0.7.0` (535fc93), `v0.8.0` (40071af), `v0.9.0` — alle gepusht. Bestehende Tags werden nie verschoben. Nutzerwunsch: nach jedem Arbeitsblock committen + pushen. `.gitattributes` erzwingt LF. Build-Artefakte (`dist/`, `node_modules/`, `.vscode-test/`) sind per `.gitignore` ausgeschlossen; **die veröffentlichten VSIX-Pakete (0.1.0, 0.3.0–0.9.0) sind seit 2026-12-01 auf Wunsch des Inhabers im Repo** (`6b428ca`) |
| Lizenz | ⚠️ `UNLICENSED` — Entscheidung des Nutzers offen; Optionen vorbereitet in [docs/LICENSE_DECISION.md](docs/LICENSE_DECISION.md) |
| Marketplace-Doku | ✅ README, CHANGELOG, SECURITY, CONTRIBUTING, CODE_OF_CONDUCT, SUPPORT, THIRD_PARTY_NOTICES, RELEASE_CHECKLIST; Planung: NEXT_STEPS, TECHNICAL_DEBT, CONTENT_BACKLOG. Offen (Nutzer): Lizenz, Publisher, öffentliches Repo, Kontakt für Verhaltenskodex/Sicherheitsmeldungen |
| Abhängigkeiten | ✅ `npm audit --omit=dev`: 0 · ⚠️ 9 Befunde nur in Dev-Werkzeugen (`@vscode/test-cli`/`mocha`/`vsce`), nicht im VSIX → TECHNICAL_DEBT #8 |
| Sichtprüfung | ✅ Browser-Vorschau (headless Edge, keine Konsolenfehler): Statistikseite inkl. Tabellenansicht und Tastatur-Tooltip, Memory Sync mit Code-Frage (0.6.0); Kommandozentrale mit Wochen-Ops- und Modi-Karte, Skill Tree mit Spezialisierungen und ★-Fokusmarkierung (0.5.0); Modi-Seite (EN/DE), laufender Speed Run mit Stoppuhr (1280 px und 640 px), Prüfungs-Karte, Code-Review mit Markieren/Feedback per Maus **und** Tastatur, Detective-Fall bis zur Belohnung, Onboarding-Sprachschritt mit drei Sprachen. Noch nicht gesehen: Nightmare-Ergebnisansicht und Test-Writing-Ergebnisse im Panel (nur per Unit-/Integrationstest geprüft) |

## 2. Schnellstart für eine neue Session

1. Diese Datei lesen, danach nur die Dateien öffnen, die die Aufgabe betrifft (Karte in §3).
2. Regeln & Konventionen: [CLAUDE.md](CLAUDE.md). Architektur bei Strukturänderungen: [ARCHITECTURE.md](ARCHITECTURE.md), Mehrsprachigkeit: [ADR 0007](docs/adr/0007-polyglot-runtime.md).
3. Prüfen vor dem Abschluss jeder Aufgabe:
   ```bash
   npm run typecheck
   npm test                  # Unit + Ausführung + Inhalte (~15 s, braucht Python; Node ist durch die Tests selbst vorhanden)
   npm run test:integration  # bei Änderungen am Extension-Host (löscht vorher den Testprofil-Speicher)
   npm run package           # nur für ein neues Release
   ```
4. UI ansehen ohne VS Code: `npm run preview` → `http://localhost:5199/?fixture=progress` (Parameter: `&path=javascript`, `&theme=minimal|retro-terminal|…`, `&lang=de`). Screenshots: headless Edge über `playwright-core` (siehe §6).

## 3. Was existiert — Karte

### Funktionen
Boot-Intro · Onboarding (Sprachwahl Python/JavaScript/TypeScript, Modul-Skip) · TypeScript mit striktem Typcheck als Pflichtprüfung · Command Center · Lernpfad mit **Kurswechsel** · Lektionen mit echter Codeausführung + Wissenschecks · Missionen (13 Typen, neu: Code Review, Debugging Detective, Test Writing) · **Wochen-Ops** (3 freiwillige Wochenziele, keine Serie) · **Spezialisierungen** pro Kurs im Skill Tree (Fokus-Empfehlung) · **Modi-Seite** mit Speed Run und Nightmare (Wiederholung gelöster Missionen), Sammlungen und geplantem Broken System · 2 Bosskämpfe · **Projektstufen** (geführt/halbgeführt/selbstständig/Capstone) · 3 Projekte mit **Standalone-Export inkl. generierter Tests** (Neon Market, Signal Archive, Dispatch Board) · **ES-Module** (JS/TS) · **TS-Mehrdatei** mit Typcheck über alle Dateien · **TS-Test-Writing** · Skill Tree pro Kurs (Zoom/Pan/Tastatur) · XP-Ledger, Level, 8 Ränge, Skill Points · Kompetenzmodell 0–5 · Memory Sync (Leitner, mit „Was gibt dieser Code aus?“-Fragen) · **Mehrdatei-Missionen** + Modus **Broken System** (Python, JS) · konfigurierbarer **Missionsordner** · **Statistikseite** (aktive Zeit geschätzt, gelöst pro Woche, Quoten, Skill-Verlauf) · Daily Challenge (nur aktiver Kurs, nie gleich der Hauptempfehlung) · **Lektionsbausteine** (Syntax Breakdown, typische Fehler, Experimente mit echter Ausführung, Tabellen; 0.9.0) · **Operation Chains** (Operation Blackout, Erfolg „Lights On“) · **Quick Session** (≈ 5/15/30/60+ Min., kein Timer) · **„Was du jetzt kannst“** (Kompetenzen statt XP) · **Live Bindings** in ES-Modulen · Comeback-Modus · 30 erreichbare Erfolge (31 definiert; „Git Happens“ ohne Inhalt) · 8 Themes · NEXUS (5 Persönlichkeiten, geskriptet) · EN/DE-Oberfläche · Export/Import/Löschen · Workspace-Trust-Sperre · optionale Docker-Sandbox · Statusleiste · Seitenleiste · Sandbox pro Sprache · Laufzeitstatus pro Sprache.

### Code-Karte (wo was liegt)

| Bereich | Dateien | Inhalt |
|---|---|---|
| Sprachen | `src/core/content/languages.ts` | Liste der Sprachen (Python, JavaScript, TypeScript, **Java**), Dateiendung, Fences, REPL-Prompt, `RUNTIME_OF`, `javaClassName` (zod-frei, auch für Webview) |
| Spielregeln (zentral) | `src/core/game/gameService.ts` | Alle Ereignisse → Speicherstand + Belohnungen; `selectPath` für Kurswechsel |
| XP / Level / Ränge | `src/core/progression/progression.ts` | Ledger, Levelkurve, Ränge, XP-Werte |
| Kompetenz / Wiederholung / Empfehlungen | `src/core/learning/*` | Kompetenz 0–5, Leitner-Boxen, nächstes Ziel (+ Fokus-Empfehlung), Daily (pro aktivem Kurs), **Wochen-Ops** (`weekly.ts`: ISO-Woche, Auswahl, Fortschritt aus Zeitstempeln, `GameService.settleWeekly()` nach jeder Aktion) |
| Spezialisierungen | `src/core/skilltree/specializations.ts`, `skilltree.json → specializations` | Fokusbereiche pro Kurs, Fortschritt per Kompetenz, Speicher `specializations[packId]` |
| Statistik | `src/core/stats/insights.ts`, `src/webview/views/Stats.tsx`, `src/webview/design/BarChart.tsx` | Aktive Zeit (Lücken ≤ 5 Min. zwischen Aktionen, `activity.activeSeconds`), Level-Verlauf (`competence[].levelUps`), abgeleitete Kennzahlen; barrierearmes Säulendiagramm mit Tabellenansicht |
| Memory Sync | `src/core/learning/spacedRepetition.ts`, `registry.reviewQuestions` (`kind: choice | predict`, `isPredictable`) | Leitner-Boxen; max. 2 Code-Lese-Fragen pro Sitzung aus verifizierten Lektionsbeispielen |
| Skill-Tree-Zustände | `src/core/skilltree/engine.ts` | locked/available/in-progress/completed/mastered |
| Erfolge, Themes, NEXUS | `src/core/achievements/definitions.ts`, `src/core/themes/themes.ts`, `src/core/nexus/nexus.ts` | |
| Inhalte laden | `src/core/content/*` | Zod-Schemas (inkl. `QUALITY_RULES_BY_LANGUAGE`), Lektions-Parser, Pack-Loader (setzt `language` je Item), Registry |
| Testauswertung | `src/core/challenges/evaluator.ts` | Harness-Ergebnis → Stages, Boss-HP, Bonus; Testvorschau in Python- oder JS-Schreibweise; `mutationChecks`/Auswertung für Test Writing; `concealForNightmare` |
| Code Review / Detective | `src/core/challenges/review.ts` | Bewertung markierter Zeilen gegen Befunde, Feedback ohne Ortsangabe unentdeckter Befunde |
| Modi & Prüfungen | `src/core/modes/modes.ts` (+ `GameService.startTrial/abandonTrial/answerReview`) | Speed Run / Nightmare-Eignung, Sammlungen, geplante Modi; Speicher `trials`, `activeTrial`, `stats.bugsFound` |
| JS-Statikanalyse | `src/core/analysis/javascript.ts` | acorn-Parser: Syntaxfehler + Qualitätsregeln im Host (führt nichts aus) |
| TypeScript | `src/core/analysis/typescript.ts` (Compiler + ts-blank-space; wird als `dist/ts/ts-tools.js` separat gebaut und vom Host per `createRequire` nachgeladen), `src/core/analysis/tsEnv.ts` (Globals-, Test-Deklarationen + Missions-tsconfig + `upgradeMissionTsconfig`, ohne Compiler-Import) | Typcheck (strict, **ein Programm über alle `.ts`-Dateien** unter virtuellem `/mission/`, `verbatimModuleSyntax` + `erasableSyntaxOnly` wie Node-Type-Stripping) → Qualitätsergebnis `typecheck`, positionstreue Typ-Entfernung, `no-any` über alle Dateien |
| Ausführung | `src/core/execution/harnessExecutor.ts` (gemeinsame Pipeline), `pythonExecutor.ts`, `nodeExecutor.ts`, `typescriptExecutor.ts`, `javaExecutor.ts` (`JAVA_FLAGS`, Quellcode-Modus), `executors.ts` (Fabrik), `pythonRuntime.ts`, `nodeRuntime.ts`, `javaRuntime.ts` (JDK ≥ 17 mit `jdk.compiler`), `processRunner.ts` | |
| Harnesses | `runtime/python/ascend_harness.py`, `runtime/node/ascend_harness.cjs`, `runtime/java/AscendHarness.java` (**unverifiziert**: In-Memory-Kompilierung, Reflection, kein Mutationsmodus) | gleiches Spec-/Ergebnisformat; Modi `tests`, `run`, **`mutation`** (Lernenden-Tests gegen Referenz + Mutanten; Mutanten nur im privaten Laufordner); **Mehrdatei**: Python importiert Nachbarmodule (pro Test frisch), Node lädt `require('./x')` im selben Sandbox-Kontext (nur Missionsordner); Stacktraces nennen die Datei |
| ES-Module / Projekte | `src/core/analysis/modules.ts` (`toCommonJs`, zeilentreu), `src/core/execution/missionFiles.ts` (`withPreparedMission`, `siblingFiles`, `convertModules`) | Umwandlung + private Kopien im Temp-Ordner (ADR 0011) |
| Projektstufen | `src/core/challenges/tiers.ts` (`TIER_RULES`, `tierIssues`, `maxHintsFor`, `revealAllowed`) | Hinweis-Obergrenze, kein Aufdecken, Anteil versteckter Tests, XP-Faktor |
| Projekt-Export | `src/core/export/standalone.ts` (`buildStandaloneProject`, `mainExports`, `literal`) + `AppController.exportProject` | Dateien + generierte Tests (unittest / node:test) + package.json/tsconfig + README |
| Werkzeuge | `eslint.config.mjs`, `scripts/lint-tokens.mjs`, `scripts/check-format.mjs`, `.editorconfig`, `.github/workflows/ci.yml`, `test/authoring/fill-outputs.test.ts` + `vitest.authoring.config.mts` | `npm run check`; `npm run content:fill` füllt `?fill`-Ausgaben aus echten Läufen |
| Lektionsbausteine | `src/core/content/lessonParser.ts` (`:::breakdown`, `:::mistake`, `:::try`), `src/webview/markdownBlocks.ts` (Tabellen, DOM-frei getestet), `LessonView.tsx` (Breakdown-Ansicht, Experiment-Editor) | ADR 0012 |
| Operation Chains | `ModuleSchema.operation`, `operationView`/`operationStep` in `views.ts`, Erfolg `lights-on` | |
| Sessions & Fähigkeiten | `src/core/learning/sessions.ts` (`quickSessions`, `recentCapabilities`) | Command-Center-Karten |
| Missionsordner | `src/core/util/missionRoot.ts`, `ChallengeWorkspace` (`filesFor`, `resetFile`; aktualisiert unveränderte alte `tsconfig.json`) | Standard: Extension-Speicher; mit `codeAscend.missions.folder` eigener Unterordner `code-ascend-missions` (nur dort wird geschrieben/gelöscht) |
| Speicherstand | `src/core/storage/*` | `SaveData` v1 (Zod), Migrationen, atomarer FileStore |
| View-Modelle | `src/core/state/views.ts`, `src/shared/viewModels.ts` | AppState (`runtimes` pro Sprache, `path.packId/language`, `packs[].active`), Lektions-/Missionsansicht (`language`) |
| Webview-Protokoll | `src/shared/protocol.ts` | Alle Nachrichten (Zod-validiert); neu in 0.4.0: `trial.start`, `trial.abandon`, `challenge.review`; 0.5.0: `specialization.select` |
| VS-Code-Anbindung | `src/extension/*` | `appController.ts` (Router), `challengeWorkspace.ts` (Missionsdateien `.py`/`.js`, `jsconfig.json` pro JS-Mission), `runtimeService.ts` (Erkennung pro Sprache), `webviewHost.ts`, `extension.ts` |
| Oberfläche | `src/webview/*` | `views/common.tsx` (`activePack`, `activeTree`, `CourseSwitch`), `views/Modes.tsx` (Modi-Seite), `views/Trial.tsx` (Stoppuhr, Banner, Prüfungs-Karte), `views/ReviewPanel.tsx` (Zeilen markieren, Evidence, Befunde), `views/*`, `design/*`, `strings.ts` (EN/DE), `store.ts` |
| Browser-Vorschau | `src/webview/preview/previewHost.ts` | lädt alle drei Packs, echte Core-Engines, keine Codeausführung; `&solved=N` markiert N Missionen als gelöst (nur Vorschau-Fixture, um Prüfungen anzusehen) |
| Inhalte | `content/packs/{python,javascript,typescript}-core/`; Entwürfe (nicht geladen, nicht im VSIX): `content/drafts/java-core/` | siehe §4; Entwürfe prüfen: `npm run drafts:fill` / `npm run drafts:test` (`scripts/drafts.mjs`, setzt `ASCEND_CONTENT_ROOT=content/drafts`) |
| Toolchains | [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md) | offizielle Download-Seiten + `winget`-Befehle (Python, Node, JDK, geplant: .NET, Go, Rust, C/C++) |
| Tests | `test/unit/*` (inkl. `jsAnalysis.test.ts`, `trials.test.ts`, `review.test.ts`), `test/unit/execution/*` (inkl. `nodeHarness.test.ts`, `mutation.test.ts`), `test/content/*`, `test/integration/*`, `test/helpers/{python,node,fixture}.ts` | |
| Build & Werkzeuge | `scripts/*.mjs`, `vite.config.mts`, `vitest.config.mts`, `.vscode-test.mjs` (räumt Testprofil auf) | |

## 4. Inhalte

### Python: Genesis Protocol (`python-core`)

| Modul | Lektionen | Missionen |
|---|---|---|
| 01 Boot Sequence | hello-operator, variables-and-types, strings-and-fstrings, format-spec | echo-chamber (predict), type-check (quiz), type-mismatch (fix), string-slicer (predict), access-granted (write), signal-formatter (complete) |
| 02 Control Flow | decisions, loops | clearance-level (write), loop-trace (predict), off-by-one (fix), neon-buzz (write), burst-detector (algorithm) |
| 03 Data Structures | functions, lists, dictionaries, sets-and-tuples, parameters-and-scope | power-grid (write), mutation-trap (predict), message-filter (complete), ghost-in-the-machine (fix), dict-trace (predict), inventory-count (write), last-transmission (write), set-trace (predict), crew-overlap (write), log-line (write), scope-trace (predict) |
| 04 Systems | reading-tracebacks, exceptions, comprehensions, clean-code, thinking-in-complexity, generators | signal-lost (fix), exception-flow (quiz), safe-parse (write), comprehension-upgrade (refactor), spaghetti-protocol (refactor), system-overload (optimize), frame-stream (write), spent-stream (fix) |
| 05 The Core | — | corrupted-core (boss) |
| 06 Neon Market | classes-and-objects, dataclasses-and-type-hints | data-drone (write), cargo-manifest (complete), neon-market (project · guided) |
| 07 Field Ops | — | pull-request-7741 (review), scan-count (detective), cargo-tests (test-writing), relay-station (broken-system) |
| 08 Operation Blackout — Operation BLACKOUT | — | lost-transmission (write), signal-decoder (write), relay-repair (fix), system-recovery (complete), network-reconstruction (write), blackout-protocol (project · semi-guided) |
| 09 Deep Core | regular-expressions, context-managers, decorators | regex-trace (predict), callsign-scanner (write), airlock (write), leaky-session (fix), decorator-trace (predict), audit-trail (write) |
| 10 Data Files (*unveröffentlicht*) | json-and-csv, files-and-paths | json-roundtrip (predict), crew-csv (write), config-loader (fix), download-sorter (write) |

Summe: 24 Lektionen, 54 Missionen (0.9.0: 22 / 50).

### JavaScript: Neon Runtime (`javascript-core`)

| Modul | Lektionen | Missionen |
|---|---|---|
| 01 First Contact | hello-runtime, strings-and-templates | boot-log (predict), const-crash (fix), callsign-format (write), type-scan (quiz) |
| 02 Logic & Loops | decisions, loops, coercion-and-truthiness | access-level (write), signal-trace (predict), loose-equality (fix), longest-rise (algorithm), coercion-lab (predict), truthy-scan (quiz), form-reader (write) |
| 03 Functions & Data | functions-and-arrays, objects-and-errors, destructuring-and-spread, closures-and-scope | array-upgrade (refactor), shared-reference (predict), inventory-value (write), safe-config (write), spread-trace (predict), settings-merge (write), loop-capture (fix), signal-throttle (write) |
| 04 The Kernel | — | kernel-daemon (boss) |
| 05 Field Ops | — | merge-request-88 (review), leaderboard-glitch (detective), frequency-tests (test-writing), cargo-router (broken-system) |
| 06 Modules & Capstone: Signal Archive | modules | import-fault (broken-system), signal-archive (project · capstone) |
| 07 Independent: Crew Ledger | — | crew-ledger (project · independent) |
| 08 Async Ops | async-and-the-event-loop | queue-order (predict), relay-retry (write), forgotten-await (fix) |
| 09 Object Lab (*unveröffentlicht*) | classes-and-this, json | this-trace (predict), squad-roster (write), lost-this (fix), json-trace (predict), save-file (complete — erste JS-`complete-code`-Mission) |

Summe: 13 Lektionen, 35 Missionen (0.9.0: 11 / 30).

### TypeScript: Type Grid (`typescript-core`)

| Modul | Lektionen | Missionen |
|---|---|---|
| 01 Type Basics | types-and-annotations, interfaces-and-unions | type-leak (fix), compile-check (quiz), drone-registry (write), status-light (write) |
| 02 Narrowing & Generics | narrowing, generics | shape-shift (write), narrow-trace (predict), null-route (fix), any-purge (refactor), first-match (write) |
| 03 The Warden | — | type-warden (boss) |
| 04 Field Ops | — | unsafe-cast (review), shield-grid (test-writing), silent-fallback (detective) |
| 05 Typed Modules & Capstone: Dispatch Board | modules-and-types | dispatch-board (project · capstone) |
| 06 Type Toolkit | utility-types, discriminated-unions, result-types | patch-profile (write), readonly-leak (fix), type-toolkit (quiz), event-router (write), missing-case (fix), result-pipeline (write) |
| 07 Typed Classes (*unveröffentlicht*) | classes-in-typescript, intersection-types | private-trace (predict), dock-registry (write), access-violation (fix, Typfehler), merge-profiles (write) |

Summe: 10 Lektionen, 24 Missionen (0.9.0: 8 / 20).

### Java: Iron Protocol (`java-core`) — **Entwurf**, nicht spielbar

| Modul | Lektionen | Missionen |
|---|---|---|
| 01 Iron Boot | hello-java, types-and-methods | echo-protocol (predict), type-scan (quiz), signal-label (write), average-drift (fix) |
| 02 Control Grid | decisions-and-switch, loops | switch-trace (predict), alert-router (write), access-denied (fix: `==` auf Strings), loop-trace (predict), pulse-counter (algorithm, 300 000 Werte) |
| 03 Cargo Bay | arrays-and-lists, maps-and-sets | list-trace (predict), cargo-crash (fix: `List.of`, null-Unboxing, Schleife), crew-roster (write), collection-scan (quiz) |
| 04 Object Forge | classes-and-objects, records-and-equality | object-trace (predict), fuel-cell (write), cargo-manifest (write, Records), duplicate-ghosts (fix: equals ohne hashCode) |
| 05 Fault Lines | exceptions, optional | finally-trace (predict), power-parse (write), silent-failure (fix), exception-scan (quiz), crew-lookup (write, Optional) |
| 06 The Iron Colossus | — | iron-colossus (boss: Stabilize/Rebuild/Purge) |

Summe: 10 Lektionen, 23 Missionen, 12 Skill-Knoten, 2 Spezialisierungen (Data Smith, Fault Hunter). Liegt in `content/drafts/java-core`; Schema-geprüft (`test/unit/java.test.ts`), aber **keine Zeile Java davon wurde je kompiliert**; Ausgaben stehen als `?fill` (dürfen nur aus echten JDK-Läufen kommen). Freigabe: JDK installieren → `npm run drafts:fill` → Diff prüfen → `npm run drafts:test` grün → nach `content/packs/` verschieben.

**Gesamt: 47 Lektionen, 113 Missionen, 5 Projekte** (aus den Packs gezählt, 2026-12-03; ohne Java-Entwurf; 0.9.0: 41 / 100). Kompetenzmatrix und Lücken: [CONTENT_BACKLOG.md](CONTENT_BACKLOG.md). Neue Inhalte didaktisch einordnen, aber immer auf **neue Blatt-Knoten** setzen — sonst würden bereits freigeschaltete Knoten bei bestehenden Spielständen wieder gesperrt (ein Knoten gilt erst als erfüllt, wenn *alle* seine Items erledigt sind). Ausgaben nie von Hand schreiben: `?fill` + `npm run content:fill`, danach `npm run test:content`.

## 5. Offene Punkte (priorisiert)

### P1 — Klein, sollte als Nächstes erledigt werden
- [x] ~~**Git-Commit** von Phase 1 + 2.x~~ → Initial-Commit + privates GitHub-Repo am 2026-11-28
- [ ] `repository`-Feld in `package.json` erst setzen, wenn das Repo öffentlich wird (sonst verweisen die von `vsce` umgeschriebenen README-Links auf ein privates Repo)
- [ ] **Lizenz** festlegen (wartet auf Nutzer) → `package.json`, `README.md`, Paket-Flag `--skip-license` entfernen
- [ ] **Seitenleiste** (Sidebar-Webview) visuell prüfen — bisher nur Panel-Ansichten per Screenshot geprüft
- [x] ~~Daily Challenge kann identisch mit dem „Nächsten Ziel“ sein~~ → erledigt in 0.2.0
- [ ] Deutsche Oberfläche zeigt noch englische Core-Texte: Erfolgsnamen/-beschreibungen, Theme-Beschreibungen, NEXUS-Sätze, XP-Gründe → über i18n-Schlüssel lokalisieren
- [x] ~~NEXUS-Sätze bei Syntaxfehlern nennen „Python“~~ → sprachneutral seit 0.3.0
- [x] ~~Onboarding-Sprachwahl mit drei Sprachen per Screenshot prüfen~~ → geprüft; dabei veralteten Hinweis „TypeScript folgt später“ korrigiert
- [x] ~~Falsch benannte `code-ascend-0.2.0.vsix`~~ → auf Nutzerwunsch („alle Versionen mit richtigem Namen“) in den Papierkorb verschoben; Release-Wächter + Git-Tags verhindern das künftig (2026-11-29)
- [ ] Screenshot-Skript ins Repo übernehmen (`scripts/screenshots.mjs` + `playwright-core` als devDependency), in TESTING.md dokumentieren
- [ ] Markdownlint-Warnungen in den Doku-Dateien (MD022/MD031/MD032/MD040) bereinigen — kosmetisch
- [x] ~~**Commit von 0.4.0**~~ → `0cd259c`, gepusht (2026-11-28)
- [ ] Nightmare-Ergebnisansicht und Test-Writing-Ergebnisse im Panel per Screenshot ansehen (Vorschau kann keine Tests ausführen → in VS Code prüfen)
- [ ] Achievement-, NEXUS- und Modus-Blockiertexte aus dem Core (Englisch) über i18n lokalisieren (gehört zum Punkt „englische Core-Texte“ oben)

### P2 — Lücken (in ROADMAP.md als Einschränkung genannt)
- [ ] Docker-Sandbox live testen (Python **und** Node-Image)
- [ ] macOS/Linux testen (Prozessgruppen-Kill, `resource`-Limits, Node-Harness)
- [x] ~~ESLint (+ Token-Lint fürs Designsystem) einführen~~ → 0.8.0 (+ Format-Check, `npm run check`, CI-Workflow mit manuellem Start)
- [x] ~~Ordner für Missionsdateien konfigurierbar machen~~ → `codeAscend.missions.folder` (0.7.0)
- [ ] Kursinhalte auf Deutsch
- [ ] Automatisierte UI-Tests (aktuell manuelle Screenshot-QA)

### P3 — Phase 2 „Expansion“ (Meilensteine, Details in ROADMAP.md)
- [x] **2.1 Polyglot** — Mehrsprachigkeit, Node-Harness, JS-Kurs (0.2.0)
- [x] **2.2 TypeScript** — Typcheck im Host als Pflichtprüfung, Typ-Entfernung + Node-Harness, Kurs „Type Grid“ (0.3.0, ADR 0008)
- [x] **2.3 Modi** (0.4.0, ADR 0009) — Modi-Seite; Prüfungen **Speed Run** + **Nightmare** auf gelösten Missionen; Missionstypen **Code Review**, **Debugging Detective** (Beweis-Tests, echte Evidence) und **Test Writing** (Mutationstests in beiden Harnesses, Python + JS); **Legacy Code** als Sammlung; Modul „Field Ops“ (7 Missionen) auf neuen Blatt-Knoten; **Broken System** → 2.6
- [x] **2.4 Weekly & Spezialisierung** (0.5.0, ADR 0010) — Wochen-Ops (abgeleitet, eigene Abrechnung, keine Serie), Spezialisierungen (2–3 pro Kurs, Fokus-Empfehlung, ★ im Baum, Erfolg „Specialist“). Weitere Skill Trees → Phase 4 (Inhaltsarbeit)
- [x] **2.5 Übung & Statistik** (0.6.0) — Memory Sync mit Code-Lese-Fragen; Statistikseite (aktive Zeit als ehrliche Schätzung, gelöst pro Woche, Quoten, Aufschlüsselungen, Skill-Verlauf); Fix: geteilte zod-Standardobjekte in Speicherständen
- [x] **2.6 Teil 1** (0.7.0) — Mehrdatei-Missionen (Python, JS), Broken System (Relay Station, Cargo Router), konfigurierbarer Missionsordner, Release-Wächter + Git-Tags
- [x] **2.6 Teil 2** (0.8.0, ADR 0011) — ES-Module, TS-Mehrdatei mit Typcheck über alle Dateien (Node-Type-Stripping-Regeln), TS-Test-Writing (Shield Grid), Projektstufen, Capstones Signal Archive (JS) + Dispatch Board (TS), Standalone-Export mit generierten Tests, ESLint + Token-Lint + Format-Check + CI-Workflow
- [x] ~~Projekte für die Stufen halbgeführt und selbstständig~~ → The Blackout Protocol (semi-guided), Crew Ledger (independent) in 0.9.0
- [x] ~~TS-Detective~~ → The Silent Fallback (0.9.0)
- [x] **0.9.0 „Knowledge Expansion“** — 41 Lektionen / 100 Missionen, Lektionsbausteine, Operation Chains, Quick Session, Live Bindings, Sicherheitsregressionen (ADR 0012)
- [ ] CI-Workflow einmal manuell auf allen drei Betriebssystemen starten (Nutzer) und Ergebnis eintragen
- [ ] **v0.10.0** Developer Codex + deutsche Kursinhalte nach ADR 0013 (Schritte in NEXT_STEPS.md)
- [x] ~~Inhalte laut CONTENT_BACKLOG P1: Python Dateien/JSON/CSV, JS JSON & Klassen & `complete-code`, TS Klassen & Intersections~~ → 2026-12-03 (Module *Data Files*, *Object Lab*, *Typed Classes*; unveröffentlicht)
- [ ] Rest aus CONTENT_BACKLOG P1: Python Testing-Grundlagen, eigene Module & `__main__`, zweite Operation Chain (JS/TS)
- [ ] **Release-Entscheidung (Inhaber):** neue Python/JS/TS-Module schon veröffentlichen oder zusammen mit Java

### P0 — Phase 4 „Multiverse“: Java (Priorität des Inhabers seit 2026-12-01)
- [x] Java-Engine: Erkennung JDK 17+, Harness, Executor, Sandbox, Testvorschau, Docker-Image, Einstellungen `javaPath`/`javaDockerImage` (ADR 0014)
- [x] Kursentwurf Modul 01 „Iron Boot“ (2 Lektionen, 4 Missionen) in `content/drafts/java-core`, Schema-geprüft
- [x] Weitere Java-Module als Entwurf (2026-12-03): Control Grid, Cargo Bay, Object Forge, Fault Lines, Boss *The Iron Colossus* — jetzt 10 Lektionen / 23 Missionen, Schema-geprüft, **unkompiliert**
- [x] Harness: `Locale.ROOT` (gleiche Ausgabe auf jedem Rechner; der bestehende Harness-Test mit `87.5%` wäre auf diesem deutschen Rechner sonst gescheitert) + Test
- [x] `npm run drafts:fill` / `drafts:test` — Entwurf in einem Schritt verifizieren
- [x] Download-Links für alle Toolchains: [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md) (2026-12-03 geprüft)
- [ ] **Blocker:** JDK 17+ zum Verifizieren — Inhaber installiert eines (z. B. `winget install EclipseAdoptium.Temurin.25.JDK`) oder startet den CI-Workflow manuell
- [ ] Harness-Tests (`test/unit/execution/javaHarness.test.ts`, 11 Tests) mit JDK grün bekommen, Fehler beheben
- [ ] `npm run drafts:fill`, Diff prüfen, `npm run drafts:test` grün, Pack nach `content/packs/java-core`, Integrationstest mit echtem Java-Lauf, Sichtprüfung, Onboarding bietet Java an
- [ ] Danach: Interfaces & Generics, Streams, geführtes Java-Projekt, Mutationsmodus + Export für Java
- [ ] Danach weitere Sprachen (C#, Go, Rust, C++ …) nach demselben Muster — jede braucht ihre Toolchain zum Verifizieren (Links in [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md); auf diesem Rechner ist nur eine .NET-3.1-**Laufzeit** ohne SDK vorhanden)

### Später (Phase 3–5, Details in ROADMAP.md)
KI-Tutor NEXUS (Provider-Interface, SecretStorage; **zurückgestellt**, vom Inhaber am 2026-12-03 bestätigt: „brauchen wir erstmal nicht“) · weitere Sprachen nach Java & Content Creator SDK · Audits, Prestige, Marketplace-Release.

## 6. Bekannte Fallstricke (Umgebung)

- **Bash-Heredocs** scheitern hier manchmal („unexpected EOF while looking for matching `'`“) und schreiben dann gar nichts → Dateien mit dem Write-Tool anlegen; Patch-Skripte als Datei in den Scratchpad schreiben und dann ausführen.
- **Backslashes/Backticks in Shell-Patches:** Python-Heredocs zerstören `\\`-Escapes in TS-Code, und `node -e "…"` in doppelten Anführungszeichen führt Backticks als Befehle aus → für Code mit `\`, `` ` `` oder `${}` immer das Edit-Tool verwenden.
- **Playwright-MCP** braucht Chrome (nicht installiert). Funktioniert: `playwright-core` im Scratchpad (`scratchpad/shots/`) + `executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'`.
- **Zeilenenden:** Python schreibt im Textmodus unter Windows `\r\n`. Patch-Skripte deshalb mit `newline='\n'` schreiben (Hilfsmodul `patchlib.py` im Scratchpad). `grep $'\r'` erkennt CRLF in dieser Shell **nicht** → mit Python im Binärmodus prüfen (`b'\r\n' in data`) oder `git ls-files --eol`. Seit 0.4.0 erzwingt `.gitattributes` LF. Patch-Texte mit Backslashes nie über Shell-Heredocs schicken, sondern als Skriptdatei (Write-Tool).
- **Heredocs ohne Anführungszeichen** (`<<EOF`) führen Backticks in Kommentaren aus → immer `<<'EOF'` und Variablen per Umgebung übergeben (`SP=… python - <<'EOF'` + `os.environ['SP']`). `cat > datei` ohne Heredoc wartet auf stdin und blockiert.
- **Vitest-Ausgaben** (`console.log`) erscheinen bei `grep` nicht zuverlässig — für Einmal-Zählungen eine bewusst fehlschlagende Assertion nutzen; Testdateien nur unter `test/unit` oder `test/content` werden gefunden.
- **EPERM beim Umbenennen (Windows):** Virenscanner/OneDrive halten frisch geschriebene Dateien kurz fest → Umbenennen mit Wiederholung (`replaceFile`, `writeResult`). Das Projekt liegt im OneDrive-Ordner, daher auch das Testprofil `.vscode-test` — dort tritt es am häufigsten auf.
- **zod-Defaults sind geteilte Objekte:** `.default({...})` gibt bei jedem `parse` dieselbe Instanz zurück → `createEmptySave()`/`migrateSave()` liefern deshalb `structuredClone`. Neue Default-Objekte nie direkt mutieren.
- **Vorschau-Fixtures:** `?fixture=progress` (+ `&solved=N`, `&due=1`, `&path=…`, `&lang=de`); Review-Schaltflächen heißen „Begin“/„Check“/„Next question“.
- **Integrationstest + TypeScript-Narrowing:** nach `assert.strictEqual(x.feld, undefined)` gilt das Feld für TS dauerhaft als `undefined` → danach über einen neu typisierten Zugriff lesen. `npm run package` startet vorher den Typcheck und bricht dann ab.
- **Docker**: CLI vorhanden, Daemon lief nicht → Docker-Runner nur auf Argument-Ebene getestet.
- **Kein JDK** auf diesem Rechner (Stand 2026-12-03; auch kein Go, Rust, GCC/Clang, kein .NET-SDK — nur eine .NET-3.1-Laufzeit). Das Ausführen eines heruntergeladenen portablen JDK wurde am 2026-12-01 vom Berechtigungssystem blockiert — nicht umgehen; der Inhaber installiert selbst (Links: [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md)). Java-Harness-Tests überspringen sich ohne JDK; `ASCEND_JAVA=<pfad zu java>` erzwingt ein bestimmtes JDK; `npm run drafts:test` scheitert ohne JDK absichtlich.
- **Java und Systemsprache:** `String.format`/`toUpperCase` folgen ohne Gegenmaßnahme der Locale des Betriebssystems (deutsch: `2,5`). Der Harness setzt deshalb `Locale.ROOT`; Lektionsbeispiele, die `main` direkt starten, laufen ebenfalls über den Harness.
- **npm 12** blockiert Install-Skripte (`@vscode/vsce-sign`, `esbuild`); Bauen/Paketieren funktioniert trotzdem.
- **Root-tsconfig hat kein DOM** → Tests dürfen nur DOM-freie Webview-Module importieren (z. B. `strings.ts`, nicht `i18n.ts`).
- **Integrationstests** nutzen ein dauerhaftes Profil unter `.vscode-test/user-data`; `.vscode-test.mjs` löscht vor jedem Lauf den CODE//ASCEND-Speicher darin (sonst schlagen Tests wegen alter Fortschritte fehl).
- Vorschau-Konsole: ein 404 für das Favicon ist erwartbar und harmlos.
- **Node-Testreporter:** Node 24 schreibt bei `node --test` ohne TTY `ℹ pass 16` (Spec-Reporter), ältere Versionen `# pass 16` (TAP) → Assertions auf beides auslegen.
- **TypeScript-Optionen ändern** heißt: `TS_MISSION_TSCONFIG` (Editor) und `COMPILER_OPTIONS` (Grader) gemeinsam ändern **und** die bisherige Form in `LEGACY_MISSION_TSCONFIGS` aufnehmen, damit vorhandene Missionsordner aktualisiert werden.

## 7. Getroffene Entscheidungen (Kurzform)

Missionen im echten Editor (ADR 0001) · deklarative Tests + vertrauenswürdiger Harness (0002) · idempotentes XP-Ledger, alles andere abgeleitet (0003) · eigenes CSS-Token-Designsystem (0004) · TypeScript 6 / esbuild / Vite 8 / React 19 / Zod 4 / Vitest 5 (0005) · Inhalte zur Laufzeit laden (0006) · **Polyglot: gleiches Spec-Format, ein Harness pro Sprache, JS-Statikanalyse im Host (acorn), VS-Code-eigenes Node als Fallback (0007)** · **TypeScript: strikter Typcheck im Host als Pflichtprüfung, positionstreue Typ-Entfernung, nur „erasable syntax“, Compiler als nachgeladenes Bündel (0008)** · **Modi: Prüfungen wiederholen gelöste Missionen (Datei-Reset, keine Hilfen, XP einmalig, Rekorde ohne XP); Review/Detective mit Beweis-Tests und echter Evidence; Test Writing als Mutationstest im Harness; neue Inhalte nur auf neuen Blatt-Knoten (0009)** · **Wochen-Ops aus echten Zeitstempeln abgeleitet und als eigene Belohnung abgerechnet, keine Wochenserie; Spezialisierungen lenken Empfehlungen, sperren nie Inhalte (0010)** · **ES-Module zeilentreu nach CommonJS, TS-Projekte als ein Programm mit Node-Type-Stripping-Regeln, Projektstufen mit festen Regeln, Standalone-Export mit generierten Tests (0011)** · **Java: JDK 17+ Pflicht, ein Harness im Quellcode-Modus, In-Memory-Kompilierung, Tests per Reflection, Dateiname = Klassenname, Inhalte erst nach echten Läufen (0014)** · Doku & Kursinhalte Englisch, Oberfläche EN/DE · XP belohnt Aufwand, Kompetenz ist getrennt · keine Dark Patterns · Fortschritt bleibt beim Kurswechsel pro Kurs erhalten, Skill-IDs sind pro Sprache präfixiert (`py.*`, `js.*`).

## 8. Änderungsprotokoll

| Datum | Änderung |
|---|---|
| 2026-11-28 | Phase 1 „Genesis“ gebaut: Doku-Set, Core-Engines, Python-Harness, Extension-Host, Webview-UI, Python-Kurs (14 Lektionen, 27 Missionen inkl. Boss & Projekt), 186 Unit-/Inhaltstests, 4 Integrationstests, VSIX 0.1.0 |
| 2026-11-28 | Installationsanleitung an den Nutzer gegeben |
| 2026-11-28 | `PROJECT_STATUS.md` angelegt; Pflege-Regel in `CLAUDE.md` verankert |
| 2026-11-28 | **Phase 2 gestartet, Meilenstein 2.1 „Polyglot“ (0.2.0):** gemeinsame Ausführungspipeline, Node-Harness, JS-Statikanalyse (acorn), Node-Erkennung mit VS-Code-Fallback, JS-Kurs „Neon Runtime“ (6 Lektionen, 13 Missionen inkl. Boss), Kurswechsel in Pfad/Skill Tree/Onboarding, Sandbox & Laufzeitstatus pro Sprache, Daily-Fix, ADR 0007; 269 Vitest + 6 Integrationstests grün, VSIX 0.2.0 |
| 2026-11-28 | **Meilenstein 2.2 „TypeScript“ (0.3.0):** Typcheck (TS 6.0, strict) als Pflichtprüfung, ts-blank-space-Ausführung über den Node-Harness, nachgeladenes Compiler-Bündel `dist/ts`, tsconfig + Globals pro Mission, Regel `no-any`, TS-Kurs „Type Grid“ (4 Lektionen, 10 Missionen inkl. Boss), NEXUS sprachneutral, THIRD_PARTY_NOTICES ergänzt (acorn, TypeScript, ts-blank-space), ADR 0008; 329 Vitest + 7 Integrationstests grün, VSIX 0.3.0 (dabei 0.2.0-VSIX versehentlich überschrieben) |
| 2026-11-28 | **Versionskontrolle:** Branch `master` → `main`, Initial-Commit des kompletten Stands 0.3.0 (vorher Typecheck + 329 Vitest grün, Secret-Scan ohne Fund), privates GitHub-Repo `code-ascend` als `origin` angelegt und gepusht |
| 2026-11-28 | **Meilenstein 2.3 „Modi“ (0.4.0):** Modi-Seite; Prüfungen Speed Run (Stoppuhr, Bestzeit, 15 XP einmalig) und Nightmare (keine Hilfen/Testdetails, 40 % XP einmalig) auf gelösten Missionen; neue Missionstypen Code Review, Debugging Detective (Beweis-Tests + echte Evidence) und Test Writing (Mutationsmodus in Python- und Node-Harness); Modul „Field Ops“ in allen drei Kursen (7 Missionen, neue Blatt-Knoten); 6 Erfolge; NEXUS-Zeilen; Onboarding-Text zu TypeScript korrigiert; Navigation auf schmalen Panels; `.gitattributes` + LF-Normalisierung; ADR 0009; 365 Vitest + 8 Integrationstests grün, VSIX 0.4.0 (1,88 MB) |
| 2026-11-28 | Commit `0cd259c` (Meilenstein 2.3 inkl. LF-Normalisierung) erstellt und gepusht |
| 2026-11-29 | **Meilenstein 2.4 „Weekly & Spezialisierung“ (0.5.0):** Wochen-Ops (3 freiwillige Ziele pro ISO-Woche, Fortschritt aus echten Zeitstempeln, 25 XP je Ziel + 50 XP Bonus, einmal pro Woche, eigene Abrechnung nach jeder Aktion, keine Serie); Spezialisierungen in allen drei Skill Trees (Fokus wählen, ★-Markierung, Fokus-Empfehlung, Erfolg „Specialist“); Erfolg „Weekly Operator“; Modi-Karte in der Kommandozentrale; Daily-Text und Wochenbonus-Anzeige ehrlich gemacht; ADR 0010; 376 Vitest + 8 Integrationstests grün, VSIX 0.5.0 |
| 2026-11-29 | Commit `32b9df1` (Meilenstein 2.4) erstellt und gepusht |
| 2026-11-29 | **Meilenstein 2.5 „Übung & Statistik“ (0.6.0):** Memory Sync mischt bis zu 2 „Was gibt dieser Code aus?“-Fragen aus verifizierten Lektionsbeispielen ein; Statistikseite (aktive Zeit pro Tag als gekennzeichnete Schätzung, gelöste Missionen pro Woche, Solo-/Erstversuchsquote, Testläufe pro Lösung, nach Kurs/Typ, Skill-Verlauf mit Datum je Kompetenzstufe); Level-ups werden mit Datum gespeichert; Fehler behoben: Speicherstände teilten verschachtelte zod-Standardobjekte; 387 Vitest + 8 Integrationstests grün, VSIX 0.6.0 |
| 2026-11-29 | Commit `cac322b` (2.5) gepusht · **Versionsnamen bereinigt:** alle VSIX geprüft (Name = interne Version = Inhalt), falsch benannte 0.2.0-VSIX in den Papierkorb, Git-Tags `v0.3.0`–`v0.6.0` gesetzt und gepusht, Release-Wächter `scripts/check-release.mjs` vor `npm run package` |
| 2026-11-29 | **Fehler behoben (0.7.0):** gelegentlicher Testläufer-Absturz „EPERM … rename“ unter Windows (Virenscanner/OneDrive halten frische Dateien kurz fest; im Projekt-OneDrive-Ordner etwa jeder dritte Integrationslauf). Beide Harnesses (`writeResult` mit Wiederholung + Direktschreiben) und der Speicherstand (`src/core/storage/replaceFile.ts`) sind jetzt robust; Absturzmeldungen nennen die erste Zeile der Ursache. 5 Integrationsläufe in Folge grün |
| 2026-11-29 | **Meilenstein 2.6 Teil 1 (0.7.0):** Mehrdatei-Missionen (Schema `files`, Workspace legt/setzt alle Dateien, Läufe speichern alle Dateien, Datei-Liste mit Öffnen-Knopf), Harness-Unterstützung (Python: frische Nachbarmodule; Node: eigener `require`-Lader im Sandbox-Kontext, nur Missionsordner; Stacktraces mit Dateinamen), Missionstyp **Broken System** + Relay Station (Python) und Cargo Router (JS), konfigurierbarer Missionsordner (eigener Unterordner), zentrale Dateinamen-Regel `missionFileName`; 397 Vitest + 9 Integrationstests grün, VSIX 0.7.0, Tag `v0.7.0` |
| 2026-11-29 | **Meilenstein 2.6 Teil 2 „Project Systems & Multi-File TypeScript“ (0.8.0, ADR 0011):** ES-Module in JS/TS (zeilentreue Umwandlung, Laden über den Missionsordner-Lader), TS-Mehrdatei mit Typcheck über alle Dateien und `.ts`-Importen, Node-Type-Stripping-Regeln (`verbatimModuleSyntax`, `erasableSyntaxOnly`; alte unveränderte Missions-tsconfigs werden aktualisiert), TS-Test-Writing (Shield Grid, neuer Knoten `ts.testing`), Projektstufen (guided/semi-guided/independent/capstone; Hinweisgrenze, kein Aufdecken, XP-Faktor), Capstones Signal Archive (JS) und Dispatch Board (TS) auf neuen Blatt-Knoten, Standalone-Export mit generierten Tests (unittest / node:test, package.json, tsconfig, README; Rückfrage vor Überschreiben), ESLint + Token-Lint + Format-Check + `npm run check` + manueller CI-Workflow; Lint-Funde behoben, `sameAnswer` zusammengeführt; Doku: CONTENT_SCHEMA, SECURITY, TESTING, ARCHITECTURE, README (falscher VSIX-Name 0.3.0 im Installationsschritt korrigiert), ROADMAP (0.7.0-Testzahl auf gemessene 401 korrigiert), neu: NEXT_STEPS, TECHNICAL_DEBT, CONTENT_BACKLOG, RELEASE_CHECKLIST, CONTRIBUTING, CODE_OF_CONDUCT, SUPPORT, docs/LICENSE_DECISION; 436 Vitest + 10 Integrationstests grün |
| 2026-11-29 | **0.9.0 „Knowledge Expansion“ (ADR 0012, ADR 0013 vorgeschlagen):** Inhalte von 24/62 auf **41 Lektionen / 100 Missionen / 5 Projekte** (Python: Format-Minisprache, Sets & Tuples, Parameter & Scope, Generatoren, Dataclasses, Deep Core mit Regex, Context Managern, Decorators; JavaScript: Coercion, Destructuring, Closures, Module, Async Ops; TypeScript: Module & import type, Type Toolkit mit Utility Types, Discriminated Unions, Result Types, Detective „The Silent Fallback“); erstes halbgeführtes Projekt (The Blackout Protocol) und erstes selbstständiges Projekt (Crew Ledger); Operation Chains (Operation Blackout, „Lights On“); Lektionsbausteine (Syntax Breakdown, Mistake/Try-Callouts, Experimente, Tabellen); Quick Session + „Was du jetzt kannst“; Live Bindings, Zyklen und Node-Fehler für fehlende Exporte in ES-Modulen; Sicherheit: realpath-Prüfung im Modul-Lader, Export-Namensprüfung, Node-Versionswarnung beim TS-Export, Regressionstests; CI-Review (Python 3.9, Artefakte); `npm run content:fill`; Audit analysiert (Dev-only, Lockfile-Neuaufbau als eigener Schritt); Visuelle Prüfung per headless Edge; 605 Vitest (1 übersprungen) + 11 Integrationstests grün |
| 2026-12-01 | VSIX-Pakete auf Wunsch des Inhabers ins Repo aufgenommen (`*.vsix` aus `.gitignore` entfernt; 8 Pakete, Namen = interne Version geprüft), Commit `6b428ca`, gepusht |
| 2026-12-01 | **Phase 4 „Multiverse“ begonnen — Java (ADR 0014)**, NEXUS auf Wunsch des Inhabers zurückgestellt: Sprache `java` in Registry, Schema (Qualitätsregeln `require-function`/`forbid-call`/`require-call`), Testvorschau in Java-Schreibweise, Laufzeiterkennung (JDK ≥ 17 mit Compiler; Einstellung, PATH, `JAVA_HOME`; klare Meldungen), Executor (Quellcode-Modus, begrenzte JVM-Flags, ≥ 20 s), Harness `runtime/java/AscendHarness.java` (In-Memory-Kompilierung aller Missionsdateien, Reflection-Aufrufe mit Typumwandlung, Ausdruckstests als eingefügte Methoden, Zeitlimits pro Test, Ausgabegrenze, Qualitätsregeln), Java-Sandbox, Docker-Image `eclipse-temurin:21-jdk`, Einstellungen `javaPath`/`javaDockerImage` (machine, restricted), Export-Sperre für Java; Kursentwurf „Iron Protocol“ Modul 01 in `content/drafts/` (aus dem VSIX ausgeschlossen); 9 Java-Unit-Tests grün, 10 Harness-Tests **übersprungen (kein JDK)**; `npm run check` grün (614 bestanden, 11 übersprungen). Ausführen eines heruntergeladenen JDK wurde vom Berechtigungssystem blockiert → Inhaber entscheidet. Keine Versionsnummer, kein Tag |
| 2026-12-03 | **Java-Kurs weiter (Entwurf) + drei neue Module für Python/JS/TS:** Java-Entwurf *Iron Protocol* auf 6 Module / 10 Lektionen / 23 Missionen / 12 Skill-Knoten erweitert (Control Grid, Cargo Bay, Object Forge, Fault Lines, Boss *The Iron Colossus*; Schema-geprüft, unkompiliert, Ausgaben `?fill`); Java-Harness mit `Locale.ROOT` + Test; `npm run drafts:fill` / `drafts:test` (`scripts/drafts.mjs`, `ASCEND_CONTENT_ROOT`). Neu und echt verifiziert: Python *Data Files* (JSON & CSV, Files & Paths; 4 Missionen), JavaScript *Object Lab* (Classes & this, JSON; 5 Missionen inkl. erster JS-`complete-code`-Mission), TypeScript *Typed Classes* (Klassen, Intersection Types; 4 Missionen) — alle auf neuen Blatt-Knoten; jetzt 47 Lektionen / 113 Missionen. [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md) mit geprüften Download-Links (JDK, .NET, Go, Rust, MSYS2/GCC, Docker) + README-Verweis. NEXUS bleibt zurückgestellt (Inhaber). `npm run check` grün: 651 bestanden, 13 übersprungen. Kein Release, keine Versionsnummer |
