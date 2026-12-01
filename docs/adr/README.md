# Architecture Decision Records

| # | Decision | Status |
|---|---|---|
| [0001](0001-editor-first-missions.md) | Missions are solved in the real VS Code editor, not in an embedded editor | Accepted |
| [0002](0002-declarative-tests-trusted-harness.md) | Declarative test specs + a trusted Python harness shipped with the extension | Accepted |
| [0003](0003-idempotent-xp-ledger.md) | XP as an idempotent, keyed ledger; levels/ranks/node states derived | Accepted |
| [0004](0004-token-design-system.md) | Hand-written CSS token design system instead of Tailwind | Accepted |
| [0005](0005-toolchain.md) | TypeScript 6, esbuild for the host, Vite 8 + React 19 for the webview, Zod 4, Vitest 5 | Accepted |
| [0006](0006-runtime-content-loading.md) | Content packs are loaded and validated at runtime (no compile step) | Accepted |
| [0007](0007-polyglot-runtime.md) | Polyglot runtime: shared spec format, one harness per language, JavaScript static checks in the host, VS Code's built-in Node as fallback | Accepted |
| [0008](0008-typescript-missions.md) | TypeScript missions: strict type check in the host as a quality result, erased code on the Node harness, lazily loaded compiler bundle | Accepted |
| [0009](0009-modes-and-new-mission-types.md) | Trials replay solved missions; Code Review / Debugging Detective with proof tests and real evidence; Test Writing as mutation testing in the harnesses; new content only on new leaf nodes | Accepted |
| [0010](0010-weekly-ops-and-specializations.md) | Weekly Ops derived from real activity and settled as their own reward, no weekly streak; specialisations steer recommendations but never gate content | Accepted |
| [0011](0011-modules-typescript-projects-and-tiers.md) | ES modules converted line-preservingly to CommonJS; TypeScript projects checked as one program under Node's type-stripping rules; project tiers with fixed rules; standalone export with generated tests | Accepted |
| [0012](0012-lesson-blocks-operations-live-bindings.md) | Lesson building blocks (breakdown, mistakes, experiments, tables), operation chains on modules, live module bindings and Node's missing-export error | Accepted |
| [0013](0013-developer-codex-and-content-localisation.md) | Developer Codex as pack content with stable concept ids; localisation as text-only overlays with structural checks | Proposed (0.10.0) |
| [0014](0014-java-as-a-fourth-language.md) | Java (Phase 4): JDK 17+ detection, one trusted harness in single-file source mode, in-memory compilation, tests by reflection with typed argument conversion; engine done, execution not yet verified | Accepted |

Template: *Context → Decision → Consequences*. New ADRs get the next number and are never rewritten — superseded ones are marked as such.
