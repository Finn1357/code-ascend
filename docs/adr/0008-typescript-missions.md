# ADR 0008 — TypeScript missions: strict type check in the host, erased code on the Node harness

**Context.** ADR 0007 left open how TypeScript is executed and graded. The point of learning TypeScript is the type checker, so grading must include real type errors — not just runtime tests. Learners should not need to install anything, and activation of the extension must stay fast.

**Decision.**

1. **Grading = tests + strict type check.** The host type-checks the mission file with the real TypeScript compiler (`strict`, `target ES2022`, `lib es2022`, no DOM, no `@types/node`; the harness globals are declared in `src/core/analysis/tsEnv.ts`). The result is reported as the quality result `typecheck`; a mission is solved only when it passes. The tests still run when there are type errors, so learners see both kinds of feedback.
2. **Execution = erased JavaScript on the existing Node harness.** `ts-blank-space` replaces type syntax with whitespace, so every line and column stays where it was and runtime errors point to the right line of the `.ts` file. No source maps, no second harness.
3. **Erasable syntax only** (the same idea as TypeScript's `erasableSyntaxOnly`): `enum`, `namespace` and constructor parameter properties are rejected with a helpful message suggesting the erasable alternative (literal unions, plain objects, explicit fields).
4. **Quality rules** run on the erased JavaScript with the existing ESTree analyser; TypeScript adds `no-any`, checked on the TypeScript AST.
5. **Lazy compiler bundle.** `src/core/analysis/typescript.ts` (compiler + ts-blank-space) is built into `dist/ts/ts-tools.js` together with the ES `lib.*.d.ts` files and loaded by the host on the first TypeScript run. `dist/extension.js` does not grow; the VSIX grows from ~0.6 MB to ~1.8 MB.
6. **Editor parity.** Every TypeScript mission folder gets a `tsconfig.json` with the grader's options and the `ascend-env.d.ts` globals, so the editor's red squiggles match the grader exactly.

**Consequences.**
- Type checking uses TypeScript 6.0 from the extension, independent of the learner's installation and of the TypeScript version bundled with VS Code.
- Content tests additionally require that every runnable TypeScript lesson block and predict-output snippet type-checks cleanly.
- ES modules (`import` / `export`) remain out of scope until multi-file projects (milestone 2.6).
- A type check costs ~0.1–0.5 s per run after the first (lib files are parsed once and cached).
