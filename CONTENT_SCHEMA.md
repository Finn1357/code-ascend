# CODE//ASCEND — Content Schema (v1)

Learning content is **data**, not code. Packs are validated with zod schemas in `src/core/content/schema.ts` (the executable source of truth; this document mirrors it). `npm run validate:content` validates every pack and `npm run test:content` additionally **executes** every reference solution, starter and snippet against the real harness.

## 1. Pack layout

```
content/packs/<pack-id>/
├─ pack.json              manifest
├─ skilltree.json         skill tree for this pack
└─ modules/<module-dir>/
   ├─ module.json         ordered items of the module
   ├─ lessons/<lesson-id>.md
   └─ challenges/<challenge-id>/
      ├─ challenge.json
      ├─ starter.py       (code types)
      ├─ solution.py      (code types)
      └─ snippet.py       (predict-output)
```

Code files use the pack language's extension (`starter.js`, `solution.ts`, `starter.java` …). Drafts that are not ready to ship live in `content/drafts/<pack-id>/` with the same layout: the extension never loads them and they are excluded from the VSIX.

**Java ([ADR 0014](docs/adr/0014-java-as-a-fourth-language.md), unreleased):** a mission file is named after its class — `missionFileName('signal-label', 'java')` → `SignalLabel.java` — so `starter.java` / `solution.java` must declare `public class SignalLabel`. Tests call `static` methods of that class; `expr` tests (and `setup` statements) are compiled *inside* the class and may call its static methods unqualified; `stdout` tests run `public static void main(String[] args)`; `raises` names the exception class (a superclass matches too). Arguments are converted from JSON to the declared parameter types (numbers, strings, `char`, `List<…>`, arrays, `Map<String, …>`, enums, records); results come back as JSON-like values (records → objects, sets → sorted lists). Lesson snippets need a `public class` with `main`. Quality rules: `require-function`, `forbid-call`, `require-call`. Not yet available: `test-writing`, project export.

IDs are lowercase kebab-case. Lesson and challenge IDs are **qualified by pack** at load time (`python-core:signal-lost`). Skill IDs are global (`py.loops`, `core.debugging`) so different trees can share a skill.

## 2. `pack.json`

```jsonc
{
  "schemaVersion": 1,
  "id": "python-core",
  "version": "1.0.0",
  "title": "Python: Genesis Protocol",
  "description": "…",
  "language": "python",            // "python" | "javascript" | "typescript" — runtime for code challenges and runnable lesson blocks
  "locale": "en",
  "runtime": { "python": ">=3.9" },
  "modules": ["01-boot-sequence", "02-control-flow"],   // folder names, in path order
  "skillTree": "skilltree.json"
}
```

## 3. `skilltree.json`

```jsonc
{
  "id": "python-foundations",
  "title": "Python Foundations",
  "nodes": [
    {
      "id": "py.loops",               // global skill id
      "title": "Loops",
      "description": "for, while, range — repeat with intent.",
      "kind": "skill",               // skill | boss | project
      "icon": "loop",
      "position": { "x": 2, "y": 1 }, // grid units, rendered by the tree view
      "requires": ["py.conditionals"]
    }
  ]
}
```
Optional since 0.5.0 — focus areas the learner can choose in the tree view (each needs at least two existing nodes):

```jsonc
"specializations": [
  { "id": "bug-hunter", "title": "Bug Hunter", "description": "…", "icon": "bug", "nodes": ["core.debugging", "py.exceptions", "py.code-reading", "py.testing"] }
]
```

Node membership is implicit: a lesson or challenge belongs to the node of its **first** skill (`skills[0]`). Boss/project nodes belong to the challenge whose `skills[0]` equals the node id.

## 4. `module.json`

```jsonc
{
  "id": "boot-sequence",
  "title": "Boot Sequence",
  "summary": "Output, variables, strings.",
  "items": ["lesson:hello-operator", "challenge:echo-chamber"],
  "placement": ["challenge:hello-operator-io"],  // optional: solving all = module tested out
  "operation": {                                 // optional since 0.9.0: an operation chain
    "codename": "BLACKOUT",                      // 2–24 upper-case letters, digits, spaces, dashes
    "intro": "03:12 — the city relay grid went dark. …",
    "outro": "06:40 — the grid hums again. …"
  }
}
```

**Operation chains** ([ADR 0012](docs/adr/0012-lesson-blocks-operations-live-bindings.md)): the module's missions (at least three) are the steps of one story; its lessons are briefings. Missions stay individually playable — only skill nodes gate them. The path shows the intro (the outro once every mission is solved) and "n/m systems restored"; each mission shows "Operation CODENAME · step/steps". Keep the story short and let it connect the *technical* tasks (the output of one mission is the input of the next).

**Placing new content:** put a new lesson or mission into the module where it belongs didactically, but give it a **new leaf skill node** as its first skill — a node is fulfilled only when all of its items are done, so adding an item to an existing node would re-lock its dependents in existing saves.

## 5. Lessons (Markdown)

```markdown
---
id: hello-operator
title: Hello, Operator
skills: [py.syntax]
minutes: 5
summary: Run your first Python code.
---

Text with **bold**, *italic* and `inline code`. Lists with `-` or `1.`. Headings with `##`/`###`.

```python run
print("SYSTEM ONLINE")
```

```output
SYSTEM ONLINE
```

:::tip
Callouts: tip | warning | nexus | info
:::

:::check
? What does `print(1 + 1)` display?
- 11
- [x] 2
- 1 + 1
> `print` shows the value of the expression.
:::
```

- A ` ```python run ` block gets a **Run** button (real execution). An immediately following ` ```output ` block is the expected output and is verified by content tests.
- A `:::check` block is a retrieval-practice question: `?` prompt, `-` options, `[x]` marks correct ones (≥ 1), `>` explanation. Checks also feed **Memory Sync**.
- Markdown subset only (no raw HTML, no links to remote images). Rendered to React elements, never via `innerHTML`. Since 0.9.0 the subset includes **pipe tables** (`| a | b |` + `|---|---|`, alignment with `:`; a pipe inside a cell is `\|`).
- Every runnable block has an **Experiment** button in the lesson view: the learner edits the code and runs their version for real (shown as "your version", not compared with the expected output).

### 5.1 Lesson building blocks (since 0.9.0, [ADR 0012](docs/adr/0012-lesson-blocks-operations-live-bindings.md))

````markdown
:::breakdown
```python
channel_text = f"CH-{channel:02d}"
```
- `f"` — the f prefix makes this an f-string
- `{channel` — the value to show
- `02` — zero-padded, minimum width 2
:::

:::mistake
**A float where `d` expects an integer.** Why it fails, how to recognise it, what to do instead.
:::

:::try
Press **Experiment** on the block above and change …
:::
````

- `:::breakdown` — exactly one fenced code block, then one line per part: `- \`fragment\` explanation` (separators `—`, `–`, `:` or `-` are optional; a continuation line is indented; a fragment containing a backtick uses double backticks). Every fragment must occur in the code (load-time content issue otherwise); every occurrence is highlighted, earlier parts win overlaps — choose fragments that are unique and do not nest.
- `:::mistake` — a typical mistake: what goes wrong, **why**, how to recognise it, what to do instead.
- `:::try` — an experiment prompt that refers to a runnable block above it.

**A good lesson** answers, depending on the topic: why the concept exists · what it means · the syntax (breakdown) · how it works at run time (runnable blocks) · common mistakes · alternative spellings · where it is used · something to try · checks that test understanding, not recall.

**Outputs are never typed in by hand.** Write ```` ```output ```` blocks as `?fill` (and `"expected": "?fill"` / `"evidence": { "stdout": "?fill" }` in predict-output and detective missions), run `npm run content:fill` — it executes every placeholder through the real harness and writes the output — review the diff, then `npm run test:content` verifies everything again. Avoid output that depends on time, randomness or the runtime version (exact error *messages* differ between Python versions; print the error *type* instead).

## 6. Challenges (`challenge.json`)

### 6.1 Common fields

| Field | Type | Notes |
|---|---|---|
| `id` | string | unique within pack |
| `type` | enum | `write-code`, `complete-code`, `fix-bug`, `refactor`, `algorithm`, `optimize`, `predict-output`, `quiz`, `boss`, `project`, `test-writing`, `code-review`, `debug-detective` |
| `title` | string | mission title |
| `difficulty` | 1–5 | T1–T5 |
| `minutes` | number | estimated |
| `skills` | string[] (≥1) | first = primary skill |
| `objective` | string | learning goal, one sentence |
| `briefing` | markdown | factual task (always shown) |
| `story` | markdown? | narrative (story mode only) |
| `hints` | string[3]? | nudge → approach → blueprint |
| `explanation` | markdown | shown after solving / reveal |
| `transfer` | boolean? | counts as transfer evidence |
| `followUp` | string[]? | "One more challenge" candidates (local ids) |
| `xp` | number? | override of the difficulty default |

### 6.2 Code challenges (`write-code`, `complete-code`, `fix-bug`, `refactor`, `algorithm`, `optimize`, `boss`, `project`)

| Field | Type | Notes |
|---|---|---|
| `starter` / `solution` | file names | `solution` is the reference, verified by tests |
| `examples` | `{ call, result }[]`? | shown in briefing |
| `tests` | TestCase[] (≥1) | see 6.4 |
| `quality` | QualityRule[]? | **required** checks (part of passing) |
| `bonus` | `{ id, title, xp?, rule }[]`? | optional objectives |
| `bugCount` | number? | bugs counted for Bug Hunter (`fix-bug`, boss) |
| `stages` | Stage[]? | **required** for boss/project |
| `boss` | `{ name, hp }`? | boss presentation |
| `starterMustFail` | boolean? (default true) | content test asserts the starter fails |
| `tier` | enum? | **required** for `project`: `guided`, `semi-guided`, `independent`, `capstone` (see 6.2b) |

### 6.2a Multi-file missions and `broken-system` (since 0.7.0)

Any code challenge (Python, JavaScript) can list further files that sit next to the main file:

```jsonc
"starter": "starter/relay_station.py",
"solution": "solution/relay_station.py",
"files": [
  { "name": "frames.py", "starter": "starter/frames.py", "solution": "solution/frames.py" }
]
```

- `name` is the file name in the learner's mission folder (same extension as the course language, unique). Python imports siblings normally; JavaScript and TypeScript use ES modules (`import { parse } from './frames.js'`, since 0.8.0) or `require('./frames')` — only files of the mission folder.
- `test:content` writes all starter files for the starter check and all solution files for the solution check.
- Tests target functions reachable from the **main** file (import what you want to test there).
- `broken-system`: a multi-file `fix-bug`-like mission with `bugCount` ≥ 2 connected faults; it counts as transfer evidence.
- TypeScript (since 0.8.0): all `.ts` files are type-checked as one program; imports use the `.ts` extension (`import type { Job } from './types.ts'`), which Node ≥ 22.18 runs natively. Type errors in another file name that file.
- Use file extensions in relative imports — the exported project runs on Node's own module loader, which needs them.

### 6.2b Project tiers (since 0.8.0, [ADR 0011](docs/adr/0011-modules-typescript-projects-and-tiers.md))

| `tier` | Hints | Hidden tests | Reveal | XP | Further rules |
|---|---|---|---|---|---|
| `guided` | ≤ 3 | any | yes | ×1 | every milestone has a visible test |
| `semi-guided` | ≤ 2 | ≥ 40 % | no | ×1.2 | — |
| `independent` | 0 | ≥ 60 % | no | ×1.5 | the starter contains comments only |
| `capstone` | ≤ 1 | ≥ 50 % | no | ×2 | ≥ 3 milestones, `sequential: true`, several files (`files`) |

Violations are load-time content issues (`tierIssues` in `src/core/challenges/tiers.ts`). Capstones should export their public API (`require-export`), so the standalone export can import it.

**Standalone export:** a solved project can be exported as a normal project with tests generated from its `tests` (visible and hidden): `python -m unittest` (Python), `node --test` (JavaScript as ES modules, TypeScript via Node's type stripping). Write `call`/`expr` tests against names the main file exports (JavaScript/TypeScript) or defines publicly (Python, no leading underscore); `test/unit/export/standalone.test.ts` runs every built-in export.

### 6.3 Stages (boss / project)

```jsonc
"stages": [
  { "id": "stabilize", "title": "Stabilize", "briefing": "Fix the three corrupted functions.", "weight": 40, "bugs": 3 }
],
"sequential": false     // true for projects: stage n+1 tested after stage n passes
```
Each test names its stage via `"stage": "<id>"`.

### 6.4 TestCase

```jsonc
{ "id": "t1", "name": "decodes a clean signal", "hidden": false, "stage": "stabilize",
  "kind": "call", "function": "decode", "args": ["…"], "kwargs": {}, "expected": "…",
  "compare": "exact", "tolerance": 1e-6, "maxMs": 1500, "hint": "for hidden tests: non-spoiling hint" }
```

| `kind` | Fields | Semantics |
|---|---|---|
| `call` | `function`, `args`, `kwargs`, `expected` | call a function from the learner's module |
| `expr` | `setup`?, `expr`, `expected` | `setup` statements then evaluate `expr` in the module namespace |
| `stdout` | `stdin`?, `expected` | run the file as `__main__`, compare printed output |
| `raises` | (`function`+`args`) or (`setup`?+`expr`), `exception` | expects an exception of that type (or subclass) |

`compare`: `exact` (default; tuples ≡ lists, sets ≡ sorted lists), `approx` (floats within `tolerance`, recursive), `unordered` (lists compared as multisets), `text` (line endings normalised, trailing whitespace per line and final newline ignored).

`maxMs` turns a test into a performance check (generous thresholds only).

### 6.5 QualityRule (AST checks, evaluated by the harness)

| `rule` | Params | Meaning |
|---|---|---|
| `forbid-node` | `node` (Python AST class, e.g. `For`, `While`, `Global`) | construct must not appear |
| `require-node` | `node` | construct must appear (e.g. `ListComp`, `Try`) |
| `forbid-call` | `name` | e.g. `eval`, `exec` |
| `require-call` | `name` | e.g. `sorted` |
| `require-function` | `name` | top-level function exists |
| `max-function-lines` | `max`, `function`? | per function (or all) |
| `max-nesting` | `max` | block nesting depth |
| `no-bare-except` | — | `except:` without type is forbidden (Python only) |
| `no-var` | — | no `var` declarations (JavaScript only) |
| `strict-equality` | — | no `==` / `!=` (JavaScript only) |
| `no-empty-catch` | — | no empty `catch {}` blocks (JavaScript, TypeScript) |
| `no-any` | — | no `any` type annotations (TypeScript only) |
| `require-export` | `name` | the main file exports `name` (JavaScript, TypeScript; since 0.8.0) |

All rules accept an optional `message`. Which rules a pack may use depends on its `language` (`QUALITY_RULES_BY_LANGUAGE` in `src/core/content/schema.ts`); using another language's rule is a load-time content issue.

**JavaScript specifics** (pack `language: "javascript"`):

- `forbid-node` / `require-node` use **ESTree** node types (`ForStatement`, `ForOfStatement`, `WhileStatement`, `ArrowFunctionExpression`, `TemplateLiteral`, `TryStatement`, …). Rules are evaluated in the extension host on the `acorn` AST; `max-nesting` resets inside functions and keeps `else if` chains on one level.
- `require-call` / `forbid-call` match plain calls (`parseInt()`) and method calls (`items.map()`).
- Tests must not use `kwargs` (Python only). `call` tests may name a top-level `function`, `const`/`let` arrow function or `module.exports` member; returned promises are awaited.
- Mission files run as scripts or, since 0.8.0, as **ES modules** (`import` / `export`; converted line-preservingly, see ADR 0011). Not supported: `import.meta`, dynamic `import()`, top-level `await`. Lesson blocks use the fences `js` or `javascript`; a runnable block in another language than the pack's is a content issue.
- Values are compared as JSON-like data: `Set` → sorted array, `Map` → object, properties with `undefined` are dropped, `null` only equals `null`.

**TypeScript specifics** (pack `language: "typescript"`, see [ADR 0008](docs/adr/0008-typescript-missions.md)):

- Everything from the JavaScript section applies; quality rules run on the type-erased code (positions are preserved), and `no-any` is checked on the TypeScript AST.
- Every run adds the implicit quality result `typecheck` (strict mode, `lib es2022`, harness globals from `src/core/analysis/tsEnv.ts`). A mission is solved only when it passes — so a `fix-bug` starter may fail through a type error alone.
- Missions use erasable syntax only: no `enum`, `namespace` or constructor parameter properties (`erasableSyntaxOnly`). Type-only imports need `import type` (`verbatimModuleSyntax`) — the rules of Node's type stripping (since 0.8.0).
- Test `expr` strings are plain JavaScript (they run against the erased code); use `expr` tests to pass functions, e.g. `firstMatch([1, 2], (n) => n > 1)`.
- Lesson fences `ts` / `typescript`. Runnable blocks and predict-output snippets must type-check cleanly (enforced by `test:content`); show type errors in non-runnable blocks.

### 6.5a `test-writing` (Python, JavaScript since 0.4.0; TypeScript since 0.8.0)

A code challenge whose **starter/solution are test files**. Instead of `tests` it has a `mutation` block:

```jsonc
"mutation": {
  "module": "cargo_limits",          // Python: import name; JavaScript: file name of the code under test (no extension)
  "subject": "cargo_limits.py",      // the correct implementation, copied next to the learner's file (read-only by convention)
  "minTests": 4,                     // implicit quality result "min-tests"
  "mutants": [
    { "id": "negative", "title": "Negative weights slip through", "file": "mutants/negative.py", "hint": "…", "hidden": false }
  ]
}
```

- Python tests are functions named `test*` using `assert`; they import the module normally (`from cargo_limits import clamp_load`). JavaScript tests register with `test('name', () => { … })` and use `assert` (`node:assert/strict`); the subject's top-level functions are globals.
- Checks: `reference` (all learner tests pass on `subject`) + one `mutant:<id>` per mutant (at least one test fails). Solved when every check passes and the quality rules (incl. `min-tests`) pass.
- `test:content` verifies the reference suite (`solution`) catches every mutant and the starter suite does not. Each mutant should change exactly one thing and needs a non-spoiling `hint`; at least three mutants per mission.
- TypeScript: the learner's tests are type-checked together with `subject` and declarations for `test` / `assert` (`ascend-testing.d.ts`, written next to the mission file). Mutants are `.ts` files and are type-erased like the subject. Subject and tests are scripts (no `import` / `export`); the subject's types (e.g. `interface Panel`) are visible in the tests.

### 6.5b `code-review` and `debug-detective` (since 0.4.0)

```jsonc
{
  "type": "code-review",               // or "debug-detective"
  "snippet": "sensor_report.py",       // shown read-only with line numbers
  "fixed": "fixed.py",                 // corrected version, shown after solving
  "maxFalsePositives": 1,              // flags on lines without a finding that are tolerated
  "findings": [
    { "id": "empty-batch", "lines": [5], "category": "bug", "title": "Division by zero for an empty batch", "explanation": "…" }
  ],
  "tests": [ /* proof tests: must fail on the snippet and pass on `fixed` */ ],
  // debug-detective only:
  "evidence": { "stdin": "optional", "stdout": "real output of the snippet", "error": "ErrorType: message (optional)" },
  "question": { "id": "cause", "prompt": "…", "options": ["…"], "answer": [1], "explanation": "…" }
}
```

- Categories: `bug`, `security`, `performance`, `readability`, `error-handling` (detective findings are always `bug`; the learner does not pick categories there).
- A finding counts as spotted when one of its `lines` is flagged with the right category. Lines must exist and may belong to only one finding.
- `test:content` runs the proof tests against both files (the snippet must fail *behaviourally* — it must still compile / type-check) and compares the detective `evidence` with a real run of the snippet.

### 6.6 `predict-output`

`snippet` (file name), `expected` (exact output), `accept`? (additional accepted outputs). Comparison is `text` mode.

### 6.7 `quiz`

```jsonc
"questions": [
  { "id": "q1", "prompt": "Which is immutable?", "code": "optional snippet",
    "options": ["list", "tuple", "dict"], "answer": [1], "explanation": "…" }
]
```
`answer` lists the correct option indices (multi-select when more than one).

## 7. Trust levels

| Pack origin | Trust | Allowed |
|---|---|---|
| Built-in (`content/packs`, shipped in the VSIX) | `builtin` | all test kinds incl. `setup`/`expr` strings |
| Imported (Phase 4) | `external` | declarative `call`/`stdout` tests only by default; `setup`/`expr` require explicit consent **and** the Docker sandbox |

See [SECURITY.md](SECURITY.md).

## 8. Versioning

`schemaVersion` is an integer. Loaders accept only versions they know; migrations convert older packs in memory. Breaking schema changes bump the version and add a migration plus a fixture test.
