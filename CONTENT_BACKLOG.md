# CODE//ASCEND — Content backlog & competence matrix

Last updated: 2026-11-29 · 0.9.0. Every item must follow [CONTENT_SCHEMA.md](CONTENT_SCHEMA.md) and pass `npm run test:content` (solutions pass, starters fail, every output from real execution — fill placeholders with `npm run content:fill`).

**Rule for every new item:** place it where it belongs didactically, but give it a **new leaf skill node** as its first skill. A node is fulfilled only when all of its items are done — adding an item to an existing node would re-lock its dependents in existing saves.

## Inventory (0.9.0, counted from the packs)

| Course | Lessons | Missions | Projects | Mission types used |
|---|---|---|---|---|
| Python — Genesis Protocol | 22 | 50 | *Neon Market* (guided), *The Blackout Protocol* (semi-guided) | all 14 types |
| JavaScript — Neon Runtime | 11 | 30 | *Signal Archive* (capstone), *Crew Ledger* (independent) | 12 types — no `complete-code`, no `optimize` yet |
| TypeScript — Type Grid | 8 | 20 | *Dispatch Board* (capstone) | 10 types — no `complete-code`, `algorithm`, `optimize`, `broken-system` yet |
| **Total** | **41** | **100** | **5** (guided, semi-guided, independent, 2 capstones) | |


## Competence matrix (gap analysis, 0.9.0)

Legend: ✅ taught with a lesson **and** practised in missions · 🟡 touched (in a lesson or mission, not both, or only briefly) · ❌ missing

### Python

| Area | Status | Where / what is missing |
|---|---|---|
| Syntax, variables, types, conversion | ✅ | Boot Sequence |
| Strings, slicing, methods | ✅ | strings-and-fstrings, Signal Formatter, Lost Transmission |
| f-strings, `format()`, format mini-language | ✅ | format-spec (breakdown), Signal Decoder, Log Line |
| Boolean logic, conditions | ✅ | decisions, Clearance Level |
| Loops | ✅ | loops, Neon Buzz, Off-by-One |
| Lists, dicts | ✅ | Data Structures module |
| Sets, tuples, unpacking | ✅ | sets-and-tuples, Set Trace, Crew Overlap |
| Comprehensions | ✅ | comprehensions, Comprehension Upgrade |
| Functions, parameters, `*args`/`**kwargs`, scope | ✅ | functions, parameters-and-scope, Log Line, Scope Trace |
| Exceptions | ✅ | exceptions, Safe Parse, Signal Decoder |
| Debugging, tracebacks | ✅ | reading-tracebacks, Field Ops, Relay Repair, Spent Stream |
| Iterators & generators | ✅ | generators, Frame Stream, Spent Stream |
| Classes, OOP | ✅ | classes-and-objects, Data Drone, Neon Market |
| Dataclasses, type hints | ✅ | dataclasses-and-type-hints, Cargo Manifest |
| Regular expressions | ✅ | regular-expressions, Regex Trace, Callsign Scanner |
| Context managers | ✅ | context-managers, Airlock, Leaky Session |
| Decorators | ✅ | decorators, Decorator Trace, Audit Trail |
| Testing | 🟡 | test-writing mission Cargo Tests; **no lesson** on `unittest`/assertions |
| Modules & packages (own modules, `import`, `__name__`) | 🟡 | used in Network Reconstruction / Blackout Protocol; **no lesson** |
| Files & paths | 🟡 | shown in context-managers (temp files); **no mission** (`pathlib`, CSV/JSON files) |
| JSON, CSV, standard library tour | ❌ | `json`, `csv`, `collections.Counter`, `datetime` |
| Algorithms & complexity | 🟡 | thinking-in-complexity, System Overload; more algorithm missions |
| Practical automation | ❌ | renaming files, parsing reports, small CLI tools (`argparse`) |

### JavaScript

| Area | Status | Where / what is missing |
|---|---|---|
| let/const, types, strings, templates | ✅ | First Contact |
| Coercion, equality, truthy/falsy, `??` | ✅ | coercion-and-truthiness, Coercion Lab, Truthy Scan, Form Reader, Loose Equality |
| Conditions & loops | ✅ | Logic & Loops |
| Functions, arrow functions | ✅ | functions-and-arrays |
| Arrays, map/filter/reduce | ✅ | functions-and-arrays, Array Upgrade, Inventory Value |
| Objects, references | ✅ | objects-and-errors, Shared Reference |
| Destructuring, spread, rest | ✅ | destructuring-and-spread, Spread Trace, Settings Merge |
| Scope & closures | ✅ | closures-and-scope, Loop Capture, Signal Throttle |
| Error handling | ✅ | objects-and-errors, Safe Config, Relay Retry |
| ES modules | ✅ | modules, Import Fault, Signal Archive |
| Promises, async/await, event loop | ✅ | async-and-the-event-loop, Queue Order, Relay Retry, Forgotten Await |
| JSON & data validation | 🟡 | Safe Config, Form Reader; **no lesson** on JSON.parse/stringify pitfalls |
| Testing | 🟡 | Frequency Tests (test writing); **no lesson** |
| Classes & `this` | ❌ | classes, `this` binding, getters |
| Higher-order functions in depth | 🟡 | callbacks, function factories partly in closures; composition missing |
| `complete-code` missions | ❌ | the type exists for Python only so far |

### TypeScript

| Area | Status | Where / what is missing |
|---|---|---|
| Annotations, inference | ✅ | types-and-annotations, Type Leak, Compile Check |
| Interfaces, aliases, unions | ✅ | interfaces-and-unions, Drone Registry, Status Light |
| Narrowing, type guards, `unknown` | ✅ | narrowing, Shape Shift, Type Warden |
| Null safety | ✅ | narrowing, Null Route, Silent Fallback |
| Generics | ✅ | generics, First Match, Dispatch Board |
| Utility types, `readonly`, `keyof`, `as const` | ✅ | utility-types, Patch Profile, Readonly Leak, Type Toolkit |
| Discriminated unions, `never`, exhaustiveness | ✅ | discriminated-unions, Event Router, Missing Case |
| Result pattern, type-safe errors | ✅ | result-types, Result Pipeline, Dispatch Board |
| Modules, `import type`, Node type stripping | ✅ | modules-and-types, Dispatch Board |
| Type-safe testing | 🟡 | Shield Grid (test writing); no lesson |
| Intersection types | 🟡 | mentioned nowhere in depth — add to a lesson |
| Classes in TypeScript (fields, `private`, `implements`) | ❌ | — |
| Mapped & conditional types | ❌ | advanced; after classes |

## P1 — next content (0.10.x)

| Item | Course | Type | Why |
|---|---|---|---|
| Testing basics (`unittest`, arrange/act/assert) | Python | lesson + write | test-writing missions exist without a lesson |
| Your own modules & `__name__ == "__main__"` | Python | lesson + broken-system | used by projects, never taught |
| Files, JSON & CSV with `pathlib` | Python | lesson + 2 missions | practical automation starts here |
| JSON pitfalls & validation | JavaScript | lesson + write | dates, `undefined`, reviver/replacer |
| Classes & `this` | JavaScript | lesson + fix (lost `this`) | common runtime bug |
| A `complete-code` mission | JavaScript | complete | variety |
| Classes in TypeScript | TypeScript | lesson + write | `private`, `readonly`, `implements` |
| Intersection types | TypeScript | add to utility-types or a new lesson | — |
| Second operation chain (JS or TS) | JS/TS | chain | Operation Blackout exists for Python only |

## P2

- A Python CLI tool project (`argparse`, files) — independent tier.
- Algorithm missions with performance tests (`maxMs`) in JavaScript and TypeScript.
- A second Code Review per course (security: injection in a template string; readability).
- Boss battle refresh: the bosses predate the new lessons — a second boss per course (e.g. an async boss for JavaScript).

## Codex & localisation (0.10.0, see ADR 0013)

- Codex entries for every breakdown in the 0.9.0 lessons (format specs, `import`/`export`, destructuring, `never`, Result) — they already contain the explanations.
- German overlays for the first two modules of each course as the pilot of the overlay loader.
