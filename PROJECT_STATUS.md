# CODE//ASCEND — Projektstatus & Arbeitsplan

> **Arbeitsgedächtnis des Projekts.** Diese Datei ist der Einstiegspunkt für jede neue Session: Sie sagt, was existiert, wo es liegt, was offen ist und was zuletzt geändert wurde — damit nicht jedes Mal der gesamte Code gelesen werden muss.
>
> **Regel:** Nach jeder Änderung am Projekt wird diese Datei aktualisiert (Kurzstatus, offene Punkte abhaken/ergänzen, Eintrag im Änderungsprotokoll). Der öffentliche Phasenplan steht in [ROADMAP.md](ROADMAP.md) — beide müssen zueinander passen.

**Stand:** 2026-11-28 · Version 0.3.0 · Phase 1 abgeschlossen · **Phase 2 läuft — Meilensteine 2.1 „Polyglot“ und 2.2 „TypeScript“ fertig, als Nächstes 2.3 „Modi“**

---

## 1. Kurzstatus

| Bereich | Stand |
|---|---|
| Build | ✅ `npm run build` (esbuild + Vite 8) |
| Typecheck | ✅ `npm run typecheck` sauber (Host/Core/Tests + Webview) |
| Tests | ✅ 329 Vitest-Tests (13 Dateien, davon 191 Inhaltsprüfungen mit echter Ausführung für Python, JavaScript **und** TypeScript) · ✅ 7 VS-Code-Integrationstests (inkl. JS- und TS-Mission, VS-Code-eigener Node-Laufzeit) — zuletzt grün am 2026-11-28 |
| Paket | ✅ `code-ascend-0.3.0.vsix` (1,75 MB, 301 Dateien — enthält das TypeScript-Compiler-Bündel). ⚠️ `code-ascend-0.2.0.vsix` wurde versehentlich mit dem 0.3.0-Stand überschrieben (gleiche Inhalte, alter Name) — nicht mehr verwenden; 0.1.0 liegt unverändert daneben |
| Git | ✅ Eigenes Repo, Branch `main`, Initial-Commit mit dem Stand 0.3.0 (Phase 1 + 2.1 + 2.2) · Remote `origin` = **privates** GitHub-Repo `code-ascend`. Build-Artefakte (`dist/`, `*.vsix`, `node_modules/`, `.vscode-test/`) sind per `.gitignore` ausgeschlossen |
| Lizenz | ⚠️ `UNLICENSED` — Entscheidung des Nutzers offen |
| Sichtprüfung | ✅ Browser-Vorschau: JS-Lernpfad (DE), Kurswechsel im Skill Tree und TS-Boss-Ansicht (inkl. Pflichtprüfung „Strict type check“) per Screenshot geprüft, keine Konsolenfehler. Sprachwahl-Schritt im Onboarding mit drei Sprachen noch nicht per Screenshot gesehen |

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
Boot-Intro · Onboarding (Sprachwahl Python/JavaScript/TypeScript, Modul-Skip) · TypeScript mit striktem Typcheck als Pflichtprüfung · Command Center · Lernpfad mit **Kurswechsel** · Lektionen mit echter Codeausführung + Wissenschecks · Missionen (10 Typen) · 2 Bosskämpfe · Projekt mit Export (nur Python) · Skill Tree pro Kurs (Zoom/Pan/Tastatur) · XP-Ledger, Level, 8 Ränge, Skill Points · Kompetenzmodell 0–5 · Memory Sync (Leitner) · Daily Challenge (nur aktiver Kurs, nie gleich der Hauptempfehlung) · Comeback-Modus · 22 erreichbare Erfolge (inkl. Polyglot) · 8 Themes · NEXUS (5 Persönlichkeiten, geskriptet) · EN/DE-Oberfläche · Export/Import/Löschen · Workspace-Trust-Sperre · optionale Docker-Sandbox · Statusleiste · Seitenleiste · Sandbox pro Sprache · Laufzeitstatus pro Sprache.

### Code-Karte (wo was liegt)

| Bereich | Dateien | Inhalt |
|---|---|---|
| Sprachen | `src/core/content/languages.ts` | Liste der Sprachen, Dateiendung, Fences, REPL-Prompt (zod-frei, auch für Webview) |
| Spielregeln (zentral) | `src/core/game/gameService.ts` | Alle Ereignisse → Speicherstand + Belohnungen; `selectPath` für Kurswechsel |
| XP / Level / Ränge | `src/core/progression/progression.ts` | Ledger, Levelkurve, Ränge, XP-Werte |
| Kompetenz / Wiederholung / Empfehlungen | `src/core/learning/*` | Kompetenz 0–5, Leitner-Boxen, nächstes Ziel, Daily (pro aktivem Kurs) |
| Skill-Tree-Zustände | `src/core/skilltree/engine.ts` | locked/available/in-progress/completed/mastered |
| Erfolge, Themes, NEXUS | `src/core/achievements/definitions.ts`, `src/core/themes/themes.ts`, `src/core/nexus/nexus.ts` | |
| Inhalte laden | `src/core/content/*` | Zod-Schemas (inkl. `QUALITY_RULES_BY_LANGUAGE`), Lektions-Parser, Pack-Loader (setzt `language` je Item), Registry |
| Testauswertung | `src/core/challenges/evaluator.ts` | Harness-Ergebnis → Stages, Boss-HP, Bonus; Testvorschau in Python- oder JS-Schreibweise |
| JS-Statikanalyse | `src/core/analysis/javascript.ts` | acorn-Parser: Syntaxfehler + Qualitätsregeln im Host (führt nichts aus) |
| TypeScript | `src/core/analysis/typescript.ts` (Compiler + ts-blank-space; wird als `dist/ts/ts-tools.js` separat gebaut und vom Host per `createRequire` nachgeladen), `src/core/analysis/tsEnv.ts` (Globals-Deklarationen + Missions-tsconfig, ohne Compiler-Import) | Typcheck (strict) → Qualitätsergebnis `typecheck`, positionstreue Typ-Entfernung, `no-any` |
| Ausführung | `src/core/execution/harnessExecutor.ts` (gemeinsame Pipeline), `pythonExecutor.ts`, `nodeExecutor.ts`, `typescriptExecutor.ts`, `executors.ts` (Fabrik), `pythonRuntime.ts`, `nodeRuntime.ts`, `processRunner.ts` | |
| Harnesses | `runtime/python/ascend_harness.py`, `runtime/node/ascend_harness.cjs` | gleiches Spec-/Ergebnisformat |
| Speicherstand | `src/core/storage/*` | `SaveData` v1 (Zod), Migrationen, atomarer FileStore |
| View-Modelle | `src/core/state/views.ts`, `src/shared/viewModels.ts` | AppState (`runtimes` pro Sprache, `path.packId/language`, `packs[].active`), Lektions-/Missionsansicht (`language`) |
| Webview-Protokoll | `src/shared/protocol.ts` | Alle Nachrichten (Zod-validiert); neu: `path.select`, `sandbox.open {language}` |
| VS-Code-Anbindung | `src/extension/*` | `appController.ts` (Router), `challengeWorkspace.ts` (Missionsdateien `.py`/`.js`, `jsconfig.json` pro JS-Mission), `runtimeService.ts` (Erkennung pro Sprache), `webviewHost.ts`, `extension.ts` |
| Oberfläche | `src/webview/*` | `views/common.tsx` (`activePack`, `activeTree`, `CourseSwitch`), `views/*`, `design/*`, `strings.ts` (EN/DE), `store.ts` |
| Browser-Vorschau | `src/webview/preview/previewHost.ts` | lädt beide Packs, echte Core-Engines, keine Codeausführung |
| Inhalte | `content/packs/python-core/`, `content/packs/javascript-core/` | siehe §4 |
| Tests | `test/unit/*` (inkl. `jsAnalysis.test.ts`), `test/unit/execution/*` (inkl. `nodeHarness.test.ts`), `test/content/*`, `test/integration/*`, `test/helpers/{python,node,fixture}.ts` | |
| Build & Werkzeuge | `scripts/*.mjs`, `vite.config.mts`, `vitest.config.mts`, `.vscode-test.mjs` (räumt Testprofil auf) | |

## 4. Inhalte

### Python: Genesis Protocol (`python-core`)

| Modul | Lektionen | Missionen |
|---|---|---|
| 01 Boot Sequence | hello-operator, variables-and-types, strings-and-fstrings | echo-chamber (predict), type-check (quiz), type-mismatch (fix), string-slicer (predict), access-granted (write), signal-formatter (complete) |
| 02 Control Flow | decisions, loops | clearance-level (write), loop-trace (predict), off-by-one (fix), neon-buzz (write), burst-detector (algorithm) |
| 03 Data Structures | functions, lists, dictionaries | power-grid (write), mutation-trap (predict), message-filter (complete), ghost-in-the-machine (fix), dict-trace (predict), inventory-count (write), last-transmission (write) |
| 04 Systems | reading-tracebacks, exceptions, comprehensions, clean-code, thinking-in-complexity | signal-lost (fix), exception-flow (quiz), safe-parse (write), comprehension-upgrade (refactor), spaghetti-protocol (refactor), system-overload (optimize) |
| 05 The Core | — | corrupted-core (boss, 3 Stages) |
| 06 Neon Market | classes-and-objects | data-drone (write), neon-market (project, 4 Meilensteine) |

Summe: 14 Lektionen, 27 Missionen.

### JavaScript: Neon Runtime (`javascript-core`, neu in 0.2.0)

| Modul | Lektionen | Missionen |
|---|---|---|
| 01 First Contact | hello-runtime, strings-and-templates | boot-log (predict), const-crash (fix), callsign-format (write, Bonus), type-scan (quiz) |
| 02 Logic & Loops | decisions, loops | access-level (write), signal-trace (predict), loose-equality (fix), longest-rise (algorithm, Performance-Test) |
| 03 Functions & Data | functions-and-arrays, objects-and-errors | array-upgrade (refactor, Bonus), shared-reference (predict), inventory-value (write, Bonus), safe-config (write) |
| 04 The Kernel | — | kernel-daemon (boss, 3 Stages) |

Summe: 6 Lektionen, 13 Missionen.

### TypeScript: Type Grid (`typescript-core`, neu in 0.3.0)

| Modul | Lektionen | Missionen |
|---|---|---|
| 01 Type Basics | types-and-annotations, interfaces-and-unions | type-leak (fix, Typfehler zeigt den Bug), compile-check (quiz), drone-registry (write), status-light (write, Bonus) |
| 02 Narrowing & Generics | narrowing, generics | shape-shift (write, Bonus), narrow-trace (predict), null-route (fix), any-purge (refactor, `no-any`), first-match (write, generisch) |
| 03 The Warden | — | type-warden (boss, 3 Stages, `unknown`-Validierung) |

Summe: 4 Lektionen, 10 Missionen. Jede Inhaltsänderung → `npm run test:content` (prüft bei TS zusätzlich, dass lauffähige Beispiele typfehlerfrei sind).

## 5. Offene Punkte (priorisiert)

### P1 — Klein, sollte als Nächstes erledigt werden
- [x] ~~**Git-Commit** von Phase 1 + 2.x~~ → Initial-Commit + privates GitHub-Repo am 2026-11-28
- [ ] `repository`-Feld in `package.json` erst setzen, wenn das Repo öffentlich wird (sonst verweisen die von `vsce` umgeschriebenen README-Links auf ein privates Repo)
- [ ] **Lizenz** festlegen (wartet auf Nutzer) → `package.json`, `README.md`, Paket-Flag `--skip-license` entfernen
- [ ] **Seitenleiste** (Sidebar-Webview) visuell prüfen — bisher nur Panel-Ansichten per Screenshot geprüft
- [x] ~~Daily Challenge kann identisch mit dem „Nächsten Ziel“ sein~~ → erledigt in 0.2.0
- [ ] Deutsche Oberfläche zeigt noch englische Core-Texte: Erfolgsnamen/-beschreibungen, Theme-Beschreibungen, NEXUS-Sätze, XP-Gründe → über i18n-Schlüssel lokalisieren
- [x] ~~NEXUS-Sätze bei Syntaxfehlern nennen „Python“~~ → sprachneutral seit 0.3.0
- [ ] Onboarding-Sprachwahl mit drei Sprachen per Screenshot prüfen (Screenshot-Skript traf den Schritt nicht)
- [ ] Veraltete `code-ascend-0.2.0.vsix` (überschrieben, siehe §1) löschen — nach Rückfrage beim Nutzer
- [ ] Screenshot-Skript ins Repo übernehmen (`scripts/screenshots.mjs` + `playwright-core` als devDependency), in TESTING.md dokumentieren
- [ ] Markdownlint-Warnungen in den Doku-Dateien (MD022/MD031/MD032/MD040) bereinigen — kosmetisch

### P2 — Lücken (in ROADMAP.md als Einschränkung genannt)
- [ ] Docker-Sandbox live testen (Python **und** Node-Image)
- [ ] macOS/Linux testen (Prozessgruppen-Kill, `resource`-Limits, Node-Harness)
- [ ] ESLint (+ Token-Lint fürs Designsystem) einführen
- [ ] Ordner für Missionsdateien konfigurierbar machen
- [ ] Kursinhalte auf Deutsch
- [ ] Automatisierte UI-Tests (aktuell manuelle Screenshot-QA)

### P3 — Phase 2 „Expansion“ (Meilensteine, Details in ROADMAP.md)
- [x] **2.1 Polyglot** — Mehrsprachigkeit, Node-Harness, JS-Kurs (0.2.0)
- [x] **2.2 TypeScript** — Typcheck im Host als Pflichtprüfung, Typ-Entfernung + Node-Harness, Kurs „Type Grid“ (0.3.0, ADR 0008)
- [ ] **2.3 Modi** — Speed Run, Debugging Detective, Code Review, Test Writing, Broken System, Legacy Code, Nightmare
- [ ] **2.4** Weekly Missions, weitere Skill Trees, Spezialisierungswahl
- [ ] **2.5** Wiederholungen mit Code-Aufgaben, bessere Statistiken
- [ ] **2.6** Projektstufen, Mehrdatei-Projekte (dann auch ES-Module), JS-Abschlussprojekt, konfigurierbarer Missionsordner, ESLint

### Später (Phase 3–5, Details in ROADMAP.md)
KI-Tutor NEXUS (Provider-Interface, SecretStorage) · weitere Sprachen & Content Creator SDK · Audits, Prestige, Marketplace-Release.

## 6. Bekannte Fallstricke (Umgebung)

- **Bash-Heredocs** scheitern hier manchmal („unexpected EOF while looking for matching `'`“) und schreiben dann gar nichts → Dateien mit dem Write-Tool anlegen; Patch-Skripte als Datei in den Scratchpad schreiben und dann ausführen.
- **Backslashes/Backticks in Shell-Patches:** Python-Heredocs zerstören `\\`-Escapes in TS-Code, und `node -e "…"` in doppelten Anführungszeichen führt Backticks als Befehle aus → für Code mit `\`, `` ` `` oder `${}` immer das Edit-Tool verwenden.
- **Playwright-MCP** braucht Chrome (nicht installiert). Funktioniert: `playwright-core` im Scratchpad (`scratchpad/shots/`) + `executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'`.
- **Docker**: CLI vorhanden, Daemon lief nicht → Docker-Runner nur auf Argument-Ebene getestet.
- **npm 12** blockiert Install-Skripte (`@vscode/vsce-sign`, `esbuild`); Bauen/Paketieren funktioniert trotzdem.
- **Root-tsconfig hat kein DOM** → Tests dürfen nur DOM-freie Webview-Module importieren (z. B. `strings.ts`, nicht `i18n.ts`).
- **Integrationstests** nutzen ein dauerhaftes Profil unter `.vscode-test/user-data`; `.vscode-test.mjs` löscht vor jedem Lauf den CODE//ASCEND-Speicher darin (sonst schlagen Tests wegen alter Fortschritte fehl).
- Vorschau-Konsole: ein 404 für das Favicon ist erwartbar und harmlos.

## 7. Getroffene Entscheidungen (Kurzform)

Missionen im echten Editor (ADR 0001) · deklarative Tests + vertrauenswürdiger Harness (0002) · idempotentes XP-Ledger, alles andere abgeleitet (0003) · eigenes CSS-Token-Designsystem (0004) · TypeScript 6 / esbuild / Vite 8 / React 19 / Zod 4 / Vitest 5 (0005) · Inhalte zur Laufzeit laden (0006) · **Polyglot: gleiches Spec-Format, ein Harness pro Sprache, JS-Statikanalyse im Host (acorn), VS-Code-eigenes Node als Fallback (0007)** · **TypeScript: strikter Typcheck im Host als Pflichtprüfung, positionstreue Typ-Entfernung, nur „erasable syntax“, Compiler als nachgeladenes Bündel (0008)** · Doku & Kursinhalte Englisch, Oberfläche EN/DE · XP belohnt Aufwand, Kompetenz ist getrennt · keine Dark Patterns · Fortschritt bleibt beim Kurswechsel pro Kurs erhalten, Skill-IDs sind pro Sprache präfixiert (`py.*`, `js.*`).

## 8. Änderungsprotokoll

| Datum | Änderung |
|---|---|
| 2026-11-28 | Phase 1 „Genesis“ gebaut: Doku-Set, Core-Engines, Python-Harness, Extension-Host, Webview-UI, Python-Kurs (14 Lektionen, 27 Missionen inkl. Boss & Projekt), 186 Unit-/Inhaltstests, 4 Integrationstests, VSIX 0.1.0 |
| 2026-11-28 | Installationsanleitung an den Nutzer gegeben |
| 2026-11-28 | `PROJECT_STATUS.md` angelegt; Pflege-Regel in `CLAUDE.md` verankert |
| 2026-11-28 | **Phase 2 gestartet, Meilenstein 2.1 „Polyglot“ (0.2.0):** gemeinsame Ausführungspipeline, Node-Harness, JS-Statikanalyse (acorn), Node-Erkennung mit VS-Code-Fallback, JS-Kurs „Neon Runtime“ (6 Lektionen, 13 Missionen inkl. Boss), Kurswechsel in Pfad/Skill Tree/Onboarding, Sandbox & Laufzeitstatus pro Sprache, Daily-Fix, ADR 0007; 269 Vitest + 6 Integrationstests grün, VSIX 0.2.0 |
| 2026-11-28 | **Meilenstein 2.2 „TypeScript“ (0.3.0):** Typcheck (TS 6.0, strict) als Pflichtprüfung, ts-blank-space-Ausführung über den Node-Harness, nachgeladenes Compiler-Bündel `dist/ts`, tsconfig + Globals pro Mission, Regel `no-any`, TS-Kurs „Type Grid“ (4 Lektionen, 10 Missionen inkl. Boss), NEXUS sprachneutral, THIRD_PARTY_NOTICES ergänzt (acorn, TypeScript, ts-blank-space), ADR 0008; 329 Vitest + 7 Integrationstests grün, VSIX 0.3.0 (dabei 0.2.0-VSIX versehentlich überschrieben) |
| 2026-11-28 | **Versionskontrolle:** Branch `master` → `main`, Initial-Commit des kompletten Stands 0.3.0 (vorher Typecheck + 329 Vitest grün, Secret-Scan ohne Fund), privates GitHub-Repo `code-ascend` als `origin` angelegt und gepusht |
