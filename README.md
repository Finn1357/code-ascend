# CODE//ASCEND

> **Don't just learn to code. Become a developer.**

CODE//ASCEND is a VS Code extension that turns learning to program into a developer RPG. You write real code in the real editor, real tests judge it, and every skill you prove grows your operator, your rank and your skill tree — wrapped in a dark, cyberpunk developer aesthetic.

No account. No server. No telemetry. No mandatory AI. Everything runs and stays on your machine.

## What you get in Phase 1 — *Genesis*

- **Cinematic start** — a skippable boot sequence and an onboarding that builds a personal path (experience, goals, intensity, interests, story mode, companion personality, English/German interface).
- **Command Center** — your next objective *with the reason why*, learning path, boss battle, voluntary daily challenge, spaced-repetition "Memory Sync", statistics, personal bests, achievements, portfolio.
- **Python: Genesis Protocol** — 6 modules, 14 interactive lessons with runnable examples and knowledge checks, 27 missions:
  write the code · complete the code · fix the bug · refactor · algorithm · optimize · predict the output · knowledge quiz.
- **Boss battle — THE CORRUPTED CORE** — three stages (stabilize, rebuild, purge), an HP bar driven by real test results, and a battle analysis.
- **Capstone project — NEON MARKET** — a shop system with a cart class, pricing engine and a real command-line checkout, in four milestones. Export it to your own folder and put it under Git.
- **New in 0.2.0 — JavaScript: Neon Runtime** — 4 modules, 6 lessons, 13 missions and the boss battle *THE KERNEL DAEMON*, executed with real Node.js. No extra install: if Node is not on your PATH, CODE//ASCEND uses the Node runtime built into VS Code. Switch courses any time; progress is kept per course.
- **New in 0.3.0 — TypeScript: Type Grid** — 3 modules, 4 lessons, 10 missions and the boss battle *THE TYPE WARDEN*. Missions are graded by the tests **and** a strict type check with the real TypeScript compiler; the editor shows the same type errors live. Nothing to install.
- **New in 0.4.0 — Modes** — **Speed Run** (race your own best time on solved missions), **Nightmare** (hard missions with almost no help), and three new mission types in every course's *Field Ops* module: **Code Review** (flag the problem lines of a pull request), **Debugging Detective** (find the cause of a bug from its real output) and **Test Writing** (your tests must catch planted bugs — real mutation testing; Python and JavaScript).
- **New in 0.5.0 — Weekly Ops & specialisations** — three optional weekly objectives (no streaks, nothing lost when you skip a week) and a focus specialisation per course in the skill tree that steers your recommendations.
- **New in 0.6.0 — Practice & statistics** — Memory Sync mixes in "what does this code print?" questions from verified lesson examples, and a statistics page shows active time (estimated, clearly labelled), solved missions per week, accuracy and when you reached each competence level per skill.
- **New in 0.7.0 — Broken System & multi-file missions** — repair small applications spread over several files whose faults are connected (Python and JavaScript); mission files can live in a folder of your choice.
- **New in 0.8.0 — Real projects** — project tiers from *guided* to *capstone*; two capstones built from several ES modules: *Signal Archive* (JavaScript) and *Dispatch Board* (TypeScript, type-checked across all files); typed test writing in TypeScript (*Shield Grid*). A finished project exports as a standalone project **with its own tests** (`npm test` or `python -m unittest`) — no CODE//ASCEND needed.
- **New in 0.9.0 — Knowledge Expansion** — 41 lessons and 100 missions across the three courses (format specs, sets, generators, dataclasses, regex, context managers, decorators; coercion, destructuring, closures, modules, async and the event loop; utility types, discriminated unions, Result types). Lessons take syntax apart piece by piece, show common mistakes and let you **experiment** with every example for real. *Operation Blackout* links six missions into one story, ending in the first semi-guided project; *Crew Ledger* is the first independent project — just a specification. The Command Center suggests a step for 5, 15 or 30 minutes and shows what you can now do, not just your XP.
- **Real execution** — an isolated Python process (or an optional locked-down Docker container) runs visible and hidden tests, AST code-quality checks and bonus objectives. Errors are underlined in the editor.
- **Honest progression** — XP rewards effort exactly once (no farming); a separate competence model (*seen → understood → assisted → independent → transfer*) shows what you can actually do. 8 ranks, skill points, 30 achievements (some hidden), 8 themes.
- **NEXUS** — a companion with five personalities (or none at all).

## Requirements

- VS Code **1.100** or newer
- **Python 3.9+** for running Python code (lessons and quizzes work without it). Detection order: setting `codeAscend.execution.pythonPath` → `py -3` (Windows) → `python3` → `python`.
- **JavaScript and TypeScript** need nothing extra (the TypeScript compiler ships with the extension). Detection order: setting `codeAscend.execution.nodePath` → `node` on the PATH (≥ 18) → VS Code's built-in Node runtime.
- Official download links for every toolchain (Python, Node.js, a JDK for the upcoming Java course, and the planned languages): [docs/TOOLCHAINS.md](docs/TOOLCHAINS.md).

## Getting started

1. Install the VSIX: *Extensions* view → `…` → *Install from VSIX…* → `code-ascend-<version>.vsix` (the newest file, currently `code-ascend-0.9.0.vsix`).
2. Click the CODE//ASCEND icon in the activity bar, or run **CODE//ASCEND: Open Command Center**.
3. Follow the boot sequence. When a mission opens, write your code in the editor and press ▶ in the editor title bar (or `Ctrl+Alt+Enter`).

## Commands

| Command | |
|---|---|
| CODE//ASCEND: Open Command Center | Main dashboard |
| CODE//ASCEND: Run Mission Tests | Run the tests of the mission file in the active editor (`Ctrl+Alt+Enter`) |
| CODE//ASCEND: Run Mission File | Run the mission program without tests |
| CODE//ASCEND: Open Skill Tree / Open Sandbox | |
| CODE//ASCEND: Export / Import Progress… | JSON backup of all local data |
| CODE//ASCEND: Delete All Local Data… | Removes profile, progress and mission files |
| CODE//ASCEND: Re-detect Runtimes (Python, Node.js, Java) | After installing or changing a runtime |

## Settings (machine scope — cannot be set by a workspace)

| Setting | Default | |
|---|---|---|
| `codeAscend.execution.pythonPath` | *(auto)* | Absolute interpreter path |
| `codeAscend.execution.sandbox` | `process` | `process` or `docker` |
| `codeAscend.execution.nodePath` | *(auto)* | Absolute Node.js path for JavaScript missions |
| `codeAscend.execution.dockerImage` | `python:3.12-alpine` | Image for Python in the Docker sandbox |
| `codeAscend.execution.nodeDockerImage` | `node:22-alpine` | Image for JavaScript in the Docker sandbox |
| `codeAscend.execution.timeoutSeconds` | `10` | Per run |

Interface preferences (theme, motion, sound, story mode, NEXUS, language) live in the Profile view.

### Mission folder

`codeAscend.missions.folder` (machine scope) — an absolute folder for your mission files. CODE//ASCEND creates `code-ascend-missions` inside it and only writes and deletes there. Empty = VS Code's private extension storage. Takes effect after a window reload.

## Privacy & security

All data is stored locally in VS Code's global storage. Running code requires a trusted workspace. Learner code runs in an isolated interpreter with a scrubbed environment, timeouts and output limits — see [SECURITY.md](SECURITY.md).

## Development

```bash
npm install
npm run build            # extension (esbuild) + webview (Vite)
npm test                 # unit, execution and content verification (Vitest)
npm run typecheck
npm run test:integration # inside a real VS Code instance
npm run preview          # webview in a browser with the real core engines (dev only)
npm run lint             # ESLint · lint:tokens (design tokens) · lint:format (LF, whitespace)
npm run check            # typecheck + all linters + tests
npm run package          # VSIX (refuses to overwrite an existing version; bump package.json + CHANGELOG first)
```

Contributing: [CONTRIBUTING.md](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Support](SUPPORT.md) · [Release checklist](RELEASE_CHECKLIST.md)

Press **F5** in VS Code to launch an Extension Development Host.

Documentation: [Product vision](PRODUCT_VISION.md) · [Architecture](ARCHITECTURE.md) · [Design system](DESIGN_SYSTEM.md) · [Game design](GAME_DESIGN.md) · [Content schema](CONTENT_SCHEMA.md) · [Security](SECURITY.md) · [Testing](TESTING.md) · [Roadmap](ROADMAP.md) · [Next steps](NEXT_STEPS.md) · [Technical debt](TECHNICAL_DEBT.md) · [Content backlog](CONTENT_BACKLOG.md) · [ADRs](docs/adr/README.md)

## License

Not yet chosen — see `package.json` (`UNLICENSED`) and the prepared options in [docs/LICENSE_DECISION.md](docs/LICENSE_DECISION.md). Bundled third-party components: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
