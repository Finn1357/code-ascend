# CODE//ASCEND — Content backlog

Last updated: 2026-11-29 · 0.8.0. Planned learning content, by priority. Every item must follow [CONTENT_SCHEMA.md](CONTENT_SCHEMA.md) and pass `npm run test:content` (solution passes, starter fails, outputs verified by real execution).

**Rule for every new mission:** put it on a **new leaf node** of the skill tree. A node counts as fulfilled only when all of its items are done — adding an item to an existing node would re-lock it in existing saves.

## Current inventory (0.8.0)

| Course | Lessons | Missions | Projects |
|---|---|---|---|
| Python — Genesis Protocol | 14 | 31 | *Neon Market* (guided) |
| JavaScript — Neon Runtime | 6 | 18 | *Signal Archive* (capstone) |
| TypeScript — Type Grid | 4 | 13 | *Dispatch Board* (capstone) |
| **Total** | **24** | **62** | 3 |

## P1 — v0.9.0

| Item | Course | Type / tier | Teaches | Notes |
|---|---|---|---|---|
| Report generator | Python | project · **semi-guided** | files of functions, dictionaries, formatting | first semi-guided project; new leaf after `neon-market` |
| Habit tracker CLI | JavaScript | project · **independent** | modules, validation, dates | comment-only starter, spec in the briefing |
| Modules & imports | JavaScript | lesson | `import` / `export`, file extensions, default vs named | the capstone uses modules without a lesson |
| Modules & `import type` | TypeScript | lesson | type-only imports, `.ts` extensions, Node type stripping | explains the `verbatimModuleSyntax` errors |
| Result types | TypeScript | lesson + write-code | discriminated unions as error values | prepares *Dispatch Board* |
| TS detective case | TypeScript | debug-detective | `as` casts hiding a runtime bug | Field Ops |
| Testing basics | all | lesson | arrange / act / assert, edge cases | before the test-writing missions |

## P2

- A second Code Review per course (security: injection in a template string; readability: nested conditionals).
- Python Broken System with classes (three files, connected faults).
- Algorithm missions with performance tests (`maxMs`) in JavaScript and TypeScript.
- Predict-output missions for async code (JavaScript).
- Memory Sync: more code-reading items from new lessons (automatic — every verified lesson block is a candidate).

## P3 — later phases

- Developer Codex entries (v0.10.0), German course text (v0.10.0).
- New technology paths (web, data, game dev) — Phase 4.
- Community packs via the Content Creator SDK — Phase 4.
