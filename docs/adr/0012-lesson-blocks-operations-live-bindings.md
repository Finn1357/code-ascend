# ADR 0012 — Lesson building blocks, operation chains and live module bindings

Status: Accepted · 2026-11-29 · Milestone 0.9.0 "Knowledge Expansion". Supersedes the "no live bindings" consequence of [ADR 0011](0011-modules-typescript-projects-and-tiers.md).

## Context

0.9.0 expands the learning content from 24 lessons / 62 missions to 41 / 100. To make that content understandable for beginners, lessons need more than prose and runnable blocks: syntax explained piece by piece, typical mistakes, and room to experiment. Missions should also be able to tell one connected story without a second mission engine. Finally, the modules lessons teach ES module semantics that the 0.8.0 conversion did not implement (live bindings, missing-export errors).

## Decision

1. **Lesson building blocks are Markdown directives, parsed and validated in the core.**
   - `:::breakdown` — one fenced code block plus one `- \`fragment\` explanation` line per part. The parser checks that every fragment occurs in the code and computes the highlighted segments (earlier parts win overlaps); the webview only renders them. Parts are buttons: pointing or focusing highlights the fragment with outline, underline and its number — never colour alone.
   - `:::mistake` and `:::try` — new callout variants for common mistakes and experiment prompts.
   - Pipe tables in the Markdown subset (DOM-free parser in `src/webview/markdownBlocks.ts`, rendered as React elements with `<th scope="col">`).
2. **Experiments run the learner's edited version for real.** Every runnable lesson block can switch to an editable textarea. `code.run` for a lesson target carries an optional `code` (≤ 20 000 characters, zod-validated); the host runs it exactly like sandbox code (Workspace Trust, harness, process limits) and marks the output as `edited` — it is not compared with the stored expected output, which belongs to the original only.
3. **Operation chains extend modules.** `module.json` may declare `operation: { codename, intro, outro }`. The module's missions become the chain's steps; lessons stay briefings. Missions remain individually playable — only skill nodes gate them. Views show progress per module ("3/6 systems restored") and the step per mission ("Operation BLACKOUT · 2/6"); the achievement *Lights On* rewards completing a chain. The loader requires at least three missions and an upper-case codename.
4. **ES module conversion keeps live bindings.** Named imports are rewritten — scope-aware, line-preserving — to property reads on the imported module object (`count` → `__ascend_m1.count`), exports are getters, and a snapshot binding is kept so harness test expressions can still use imported names. Every converted module writes its export names on line 1 (`__ascend_exports`), available even during circular imports; an import of a name that is not exported throws Node's own `SyntaxError: The requested module '…' does not provide an export named '…'` at the import line.
5. **Quick sessions and capabilities are derived, never timed.** The Command Center suggests one open path item per rough budget (≈ 5 / 15 / 30 / 60+ minutes, from the content's own `minutes`; Memory Sync for 5 minutes when skills are due) and lists the latest competence levels as capabilities (the skill node's description). No timer, no countdown, nothing lost for taking longer.
6. **New content lands on new leaf nodes, placed where it belongs didactically.** A lesson about the format mini-language sits in module 1, but on its own node `py.formatting`; existing saves are never re-locked.

## Consequences

- Lesson authors get reusable, validated tools; a typo in a breakdown fragment is a load-time content issue, not a broken highlight.
- Experiments add no new execution path: the security properties of the sandbox apply unchanged (see SECURITY.md).
- Module semantics now match Node closely enough to teach them: counters across modules, circular imports and missing exports behave as in real ES modules (covered by unit tests with real runs). `import.meta`, dynamic `import()` and top-level `await` stay unsupported with a hint.
- Expected outputs in lessons are filled by real execution (`npm run content:fill`) and verified again by `test:content`; nothing is typed in by hand.
- Lesson block ids are positional (`b1`, `b2` …). They are only used for transient run outputs today; localisation (ADR 0013) will need stable ids.
