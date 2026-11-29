# ADR 0013 — Developer Codex and content localisation (design for 0.10.0)

Status: **Proposed** · 2026-11-29 · prepared in 0.9.0, to be implemented in 0.10.0. Nothing of this is built yet.

## Context

Two v0.10.0 goals touch the content model:

- a **Developer Codex** — a searchable, offline handbook inside VS Code (syntax, operators, built-ins, error messages, formatting, patterns, cheat sheets) that a learner can open from a lesson, a mission or an error, without AI;
- **German course content**, while the UI is already English and German.

Constraints: stable content ids (progress is keyed by them), no duplicated executable tests, unchanged code in every language, clear fallbacks, long German texts in narrow panels, and the existing guarantee that every output is real.

## Decision (proposed)

### Codex

1. **Entries are pack content**, one Markdown file per concept in `content/packs/<pack>/codex/<concept>.md`, using the existing lesson Markdown (including `:::breakdown`, `:::mistake`, tables and runnable blocks — verified by `test:content` like lessons).
2. **Stable concept ids** qualified like skills: `py.fstring-format`, `js.nullish-coalescing`, `ts.import-type`. Frontmatter: `id`, `title`, `kind` (`syntax` · `operator` · `builtin` · `error` · `pattern` · `cheatsheet`), `aliases` (search terms such as `:02d`, `??`), `related` (other concept ids), `skills` (skill nodes it supports).
3. **Links in both directions:** lessons, missions and breakdown parts may reference concepts (`concepts: [py.fstring-format]` in frontmatter; `- \`{channel:02d}\` → py.fstring-format …` in a breakdown). The loader checks every reference. The registry derives the reverse links ("used in these lessons and missions").
4. **Errors map to entries:** a small table per pack maps error types/messages (`ValueError: Unknown format code 'd'`, `TS1484`, `does not provide an export named`) to concept ids, so the result view can offer "Explain this error".
5. **Search** is a local, precomputed index (title, aliases, headings) built at load time — no network, no AI. NEXUS (Phase 3) may later *link* to entries but never replaces them.

### Content localisation

6. **Overlay files, never copies of executable content.** A translation of `lessons/format-spec.md` is `lessons/format-spec.de.md`; a translation of a mission is `challenge.de.json` next to `challenge.json`, containing **only text fields** (title, objective, briefing, story, hints, explanation, test names and hints, stage titles, finding texts, question texts). Tests, code, expected values, quality rules and file names exist once, in the base file.
7. **Structural equality is checked:** a lesson overlay must have the same blocks in the same order with identical code; check blocks keep their answers (only the text changes). `test:content` fails on any difference, so a translation can never change what is executed or graded.
8. **Stable block ids:** blocks get explicit ids where an overlay must address them (`:::check scan-count`, already supported for checks); code and breakdown blocks are matched by position *and* identical code.
9. **Fallback chain:** UI language → pack locale (`en`). Missing overlays or missing fields fall back per field, and the view marks untranslated text (`lang="en"` on the element, so screen readers switch pronunciation).
10. **Ids and progress are language-independent.** Overlays never change ids; switching the language keeps every lesson, mission, competence level and XP entry.
11. **Glossary:** a per-language glossary keeps technical terms consistent (keep `f-string`, `list`, `Promise` in English; translate explanations). Long German compounds are handled by the existing responsive layout (`overflow-wrap: anywhere` where needed) and checked by screenshots at 420 px.

## Consequences

- One content tree serves both languages; translations cannot break tests or outputs.
- The Codex reuses the lesson parser and its validation instead of a second format.
- 0.10.0 work: codex schema + loader + registry links, codex view (search, entry, back links), "explain this error" mapping, overlay loader + structural checks, German overlays for the first modules and the UI text of core strings (achievements, NEXUS lines, XP reasons — see TECHNICAL_DEBT).
