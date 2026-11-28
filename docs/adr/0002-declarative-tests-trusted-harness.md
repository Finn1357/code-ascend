# ADR 0002 — Declarative tests and a trusted harness

**Context.** Challenges need real, trustworthy test execution. Content should be extensible by third parties later without letting packs smuggle arbitrary host code.

**Decision.** Tests are declared as data (`call`, `expr`, `stdout`, `raises`, compare modes, `maxMs`, AST quality rules). The only executable test code is `runtime/python/ascend_harness.py`, shipped with the extension. The harness writes incremental JSON results so a timeout can be attributed to the running test; per-test watchdogs keep one endless loop from sinking the whole run.

**Consequences.**
- Results are real and structured; hidden-test details can be stripped on the host.
- Built-in packs may use `expr`/`setup` strings; external packs (Phase 4) are restricted to `call`/`stdout` unless sandboxed and consented (see SECURITY.md).
- Every language needs its own harness; the declarative format is designed to be reusable (Node harness for JS/TS in Phase 2).
