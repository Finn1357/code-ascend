# ADR 0005 — Toolchain

**Context.** In November 2026 npm's `latest` tags are TypeScript 7 (native Go port), Vite 8 (Rolldown), Vitest 5, React 19.3, Zod 4.

**Decision.** TypeScript **6.0** (last JS-API release: best compatibility with tooling that uses the compiler API), esbuild for the extension host bundle, Vite 8 + @vitejs/plugin-react 6 for the webview, Zod 4 for schemas, Vitest 5 for unit/content tests, @vscode/test-cli + test-electron for integration tests. `engines.vscode` is `^1.100.0` with matching `@types/vscode`.

**Consequences.**
- `npm run typecheck` is the type gate (bundlers only strip types).
- Moving to TypeScript 7 later is a version bump once the surrounding tooling supports it.
