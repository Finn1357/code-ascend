# ADR 0011 — ES modules, TypeScript projects, project tiers and standalone export

Status: Accepted · 2026-11-29 · Milestone 2.6 part 2 · *Live bindings: the "no live bindings" consequence is superseded by [ADR 0012](0012-lesson-blocks-operations-live-bindings.md) (0.9.0).*

## Context

Milestone 2.6 part 2 asks for real projects: multi-file TypeScript with a type check across files, ES modules in JavaScript, TypeScript test writing, project tiers from guided to capstone, and capstones that are exportable and run on their own. Constraints from earlier decisions:

- Learner code runs inside the trusted harness, in a `node:vm` context with a mission-folder-only `require` (ADR 0007, 2.6 part 1). Inside a vm *script*, `import` and `export` are syntax errors; vm *modules* are still experimental and would need a second loader.
- Error lines in results must point at the learner's own lines (ADR 0008: position-preserving type erasure).
- The editor and the grader must agree (per-mission `tsconfig.json`).
- An exported project must give the same verdict as the game, without CODE//ASCEND.

## Decision

1. **ES modules are converted, not emulated.** `toCommonJs` (`src/core/analysis/modules.ts`, acorn) rewrites `import`/`export` to `require`/`module.exports` **line-preservingly**: each statement is replaced on its own lines (padded with the same number of newlines); export assignments go on one extra line at the very end. Supported: named/default/namespace/side-effect imports, export declarations, `export { a as b }`, `export default`, re-exports and `export *`. Rejected with a hint: `import.meta`, dynamic `import()`, top-level `await`. Plain scripts stay byte-for-byte unchanged. The converted copies run from a private temp folder (`withPreparedMission`); the learner's files are never modified. Bindings are copied at import time (no live bindings), which is invisible for the module patterns missions teach.
2. **TypeScript projects are one program.** All `.ts` files of the mission folder are checked together in one in-memory program under a virtual `/mission/` directory (`typeCheckFiles`), so a wrong type in `validate.ts` is reported where it is used in `board.ts`. Errors in other files name the file (`types.ts line 6: TS2322 …`); only main-file errors carry an editor line. Each file is then erased (ts-blank-space), converted, and run. `import … from './types.ts'` is allowed (`allowImportingTsExtensions`) and mapped to the erased `types.js` at run time.
3. **The rules of Node's type stripping apply.** The grader and the mission `tsconfig.json` use `verbatimModuleSyntax` and `erasableSyntaxOnly`: a type-only import needs `import type`, and only erasable syntax compiles — exactly what `node file.ts` (Node ≥ 22.18) accepts. Unchanged mission configs written by 0.3–0.7 are upgraded in place; a config the learner edited is never overwritten (`upgradeMissionTsconfig`).
4. **TypeScript test writing** checks the learner's tests together with the code under test and declarations for `test`/`assert` (`ascend-testing.d.ts`); every mutant is erased the same way. A test that calls the code with wrong types fails the type check.
5. **Project tiers are data with fixed rules** (`src/core/challenges/tiers.ts`): *guided* (3 hints, reveal allowed), *semi-guided* (2 hints, ≥ 40 % hidden tests), *independent* (no hints, ≥ 60 % hidden, minimal starter), *capstone* (1 hint, ≥ 50 % hidden, ≥ 3 sequential milestones, multi-file). The loader reports violations as content issues; the game service enforces hint caps and the reveal ban; project XP scales with the tier (×1 … ×2, rounded to 5). Capstones require their public API to be exported (`require-export` quality rule), which is also what makes them testable from outside.
6. **Standalone export is generated from the mission's own checks** (`src/core/export/standalone.ts`, pure). The exported folder holds the learner's files plus tests for the ecosystem's built-in runner — `python -m unittest`, `node --test` (JavaScript, `"type": "module"`), `node --test` on `.ts` (TypeScript via type stripping) — a README and project files. The generated tests contain a copy of the harness comparison rules (normalisation, strict equality, tolerance, unordered, text), so they agree with the in-game verdict. No dependencies are needed to run program or tests; the TypeScript export pins the compiler version for an optional `npm run typecheck`. Problems that would break the export (relative imports without an extension, tested functions that are not exported) are reported as warnings.

## Consequences

- JavaScript and TypeScript missions can use real module syntax without changing the harness or its sandbox; the security boundary (mission-folder-only loading, no host `require`) is unchanged.
- Line numbers in results stay exact for both conversions; this is covered by unit tests.
- A test in `test/unit/export/standalone.test.ts` exports every built-in project and runs the generated tests with the real runners: the reference solution must pass, the starter must fail.
- Live bindings, circular imports with re-assigned exports, `import.meta` and top-level `await` are out of scope; the first three are rare in learning projects, top-level `await` gets a clear hint.
- New tiers or tier rules are a code change in `tiers.ts` plus content tests — deliberately not configurable per pack.
