# ADR 0014 — Java as the fourth language (Phase 4)

Status: Accepted · 2026-12-01 · Phase 4 "Multiverse" started (NEXUS / Phase 3 deliberately skipped for now at the owner's request). **Implementation: engine done, not yet executed** — see "Verification status".

## Context

The owner asked to continue with Phase 4 and add more languages, Java first. Java differs from the existing languages in ways that matter for the trusted-harness model (ADR 0002, 0007):

- code must be **compiled** before it runs, and a public class must live in a file of the same name;
- there is no REPL-style module namespace: functions are static methods of a class;
- values cross the boundary between JSON test specs and a statically typed language;
- the JVM starts slower than Python or Node.

## Decision

1. **A JDK 17+ is required** (not only a JRE): detection runs `java -XshowSettings:properties --list-modules -version` and accepts a candidate only with Java ≥ 17 **and** the `jdk.compiler` module. Order: `codeAscend.execution.javaPath` (machine scope, restricted) → `java` on the PATH → `$JAVA_HOME/bin/java`. The messages name the concrete problem (too old, runtime without compiler, nothing found).
2. **One trusted harness file, started in single-file source mode:** `java [bounded JVM flags] runtime/java/AscendHarness.java --spec … --out …`. No build step, nothing to install besides the JDK. Same spec and result format as the Python and Node harnesses, so evaluator, views, trials and XP work unchanged.
3. **In-memory compilation** with `javax.tools`: every `.java` file of the mission folder is compiled together (multi-file missions work like in Python/JS). Each unit is named after its public type, so lesson snippets and test files compile regardless of their file name. Compile errors become `syntax-error` results with line and column; errors in sibling files name the file (like ADR 0011).
4. **Tests by reflection in a fresh class loader** whose parent is the platform loader — learner code cannot see the harness classes:
   - `call`: a `static` method of the main class, overloads chosen by parameter count and convertible arguments; JSON values are converted to the declared parameter types, generics included (`int`, `double`, `String`, `char`, `List<Integer>`, `int[]`, `Map<String, …>`, enums, records).
   - `expr` (and `raises` with `expr`): the expression — with optional `setup` statements — becomes a static helper method **inserted into the main class** before its closing brace, so expressions call the learner's static methods unqualified and no learner line moves. All helpers compile together; per test only if that fails, so one broken expression cannot break the others.
   - `stdout`: `main(String[])` with `System.in` replaced; `raises`: the class or a superclass matches by simple name.
   - Results are converted to JSON-like values (records → objects, sets → sorted lists, arrays/collections → lists) and compared with the same rules as the other harnesses.
   - Each test runs on its own daemon thread with a timeout; after a timeout the remaining tests are `not-run`, the result is written, and the JVM is halted so runaway threads cannot keep running.
5. **Quality rules for Java:** `require-function` (reflection), `forbid-call` / `require-call` (a scan of the source with comments and strings blanked; declarations are not calls). Further rules need a Java parser and are out of scope for now.
6. **Mission files are named after their class:** `missionFileName('signal-formatter', 'java')` → `SignalFormatter.java`; the sandbox is `sandbox/java/Sandbox.java`. Java runs get at least 20 s (JVM start + compile). Docker image: `eclipse-temurin:21-jdk`.
7. **Not yet for Java:** test-writing missions (mutation mode), standalone project export (needs a Java test generator) — both are refused with a clear message.
8. **Content follows the existing rules:** a Java pack (`content/packs/java-core`) ships only after every output came from a real run (`npm run content:fill`) and `test:content` passed with a JDK. Until then the first module lives as a draft in `content/drafts/java-core` — loaded by a unit test for schema validity, never by the extension, excluded from the VSIX.

## Verification status (honest)

- **Verified without a JDK:** language registry, mission file names, detection (parsing real `java` output formats, fallbacks, error messages), executor command, Java test previews, export guard, the draft pack against the real loader — unit tests, all green.
- **Not executed:** the harness itself and the 11 harness tests in `test/unit/execution/javaHarness.test.ts` (they skip without a JDK). No JDK is installed on the development machine; downloading a portable one was not permitted in that session. The tests run automatically wherever a JDK 17+ is found — locally after installing one, or in the CI workflow (GitHub's Ubuntu runners ship a JDK).

### Additions (2026-12-03)

- The harness calls `Locale.setDefault(Locale.ROOT)` before anything else: `String.format("%.1f", 2.5)` and `toUpperCase()` give the same result on every machine (a German system would otherwise print `2,5`), so outputs filled on one machine hold on all of them. A harness test covers it.
- `npm run drafts:fill` / `npm run drafts:test` run the authoring fill and the content execution tests against `content/drafts` (`ASCEND_CONTENT_ROOT`). Unlike the normal suite, the draft run **fails** when a draft's language has no toolchain — a draft is only verified by real runs.
- The course draft now has 6 modules, 10 lessons and 23 missions. None of its Java code has been compiled yet.

## Consequences

- Adding Java needed no change to the evaluator, game rules, views or protocol — the spec/result contract carried it.
- The next languages (C#, Go, Rust, C++ …) follow the same recipe: detection, one trusted harness, an executor, file naming, then content verified by real runs.
- Start-up cost: single-file source mode compiles the harness on every run (about a second). If that proves too slow, the executor can compile the harness once into the extension's storage and run it from there.
