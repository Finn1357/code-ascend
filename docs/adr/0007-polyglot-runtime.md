# ADR 0007 — Polyglot runtime: one spec format, one harness per language, static checks in the host

**Context.** Phase 2 adds JavaScript (and later TypeScript). Phase 1 had a single Python harness that also performed the AST quality checks. A second language needs: execution with the same declarative test format, quality rules on its own syntax tree, and a runtime that learners actually have. Many learners who pick JavaScript have VS Code but no separate Node.js installation.

**Decision.**

1. **Same spec and result format for every language.** `HarnessExecutor` (`src/core/execution/harnessExecutor.ts`) owns the shared pipeline — temp dir, spec file, local process or Docker, incremental result, timeout attribution. `PythonExecutor` and `NodeExecutor` only choose the command. `createExecutor(language)` maps a language to its executor.
2. **Node harness** (`runtime/node/ascend_harness.cjs`): plain CommonJS, no dependencies, Node ≥ 18. A fresh `node:vm` context per test isolates state, `runInContext({ timeout })` stops endless loops per test, returned promises are awaited with a deadline, learner timers are tracked and cleared, output is capped. `vm` is used for isolation and timeouts, **not** as a security boundary — the separate restricted process (and optionally Docker) stays the boundary, exactly as for Python.
3. **Static checks for JavaScript run in the extension host** (`src/core/analysis/javascript.ts`, `acorn` parser): syntax errors are reported before any process starts, and quality rules are evaluated on the ESTree AST. Parsing never executes learner code. The harness stays dependency-free.
4. **Runtime detection** for Node: configured `codeAscend.execution.nodePath` → `node` on the PATH → **VS Code's own runtime** (`process.execPath` with `ELECTRON_RUN_AS_NODE=1`). JavaScript therefore works without installing anything.
5. **Language-specific quality rules** are declared per language (`QUALITY_RULES_BY_LANGUAGE`) and validated when a pack loads (`no-var`, `strict-equality`, `no-empty-catch` for JavaScript; `no-bare-except` for Python). `kwargs` in tests are Python-only.
6. **Mission files** get the language's extension; every JavaScript mission folder receives a small `jsconfig.json` so VS Code's JS service treats it as its own project (no "Cannot redeclare" clashes between mission files, no DOM globals).

**Consequences.**
- A new language = an entry in `core/content/languages.ts`, a runtime detector, an executor, a harness and (optionally) a static analyser. The game, UI and content tooling are already language-agnostic.
- `acorn` (MIT, ~110 KB minified) is bundled into the host.
- TypeScript (milestone 2.2) still needs a decision on transpilation and type checking; the most likely path is transpile-only execution plus type errors surfaced as quality results.
- The embedded runtime is the Node version bundled with VS Code, which changes with VS Code updates; the minimum (Node 18) is far below what current VS Code ships.
