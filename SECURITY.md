# CODE//ASCEND — Security

## 1. Threat model

| Asset | Threat | Mitigation |
|---|---|---|
| Host machine | Learner code (or code from content) runs with too many rights | Isolated execution (§2), Workspace Trust gate, optional Docker sandbox |
| Host machine | A malicious **workspace** points the extension at a malicious interpreter | Execution settings are `machine`-scoped (cannot be set by workspace settings) and declared as `restrictedConfigurations`; execution disabled in Restricted Mode |
| Host machine | A malicious **content pack** smuggles executable code | Content is declarative; built-in packs only in Phase 1; external packs (Phase 4) restricted to declarative tests unless sandboxed and consented (§4) |
| Webview | XSS via content or test output | Strict CSP with nonce, no `innerHTML`/`dangerouslySetInnerHTML`, Markdown rendered to React elements, output rendered as text |
| Extension host | Forged/malformed webview messages | Every incoming message validated with zod (`src/shared/protocol.ts`); unknown messages dropped |
| User data | Leakage of progress/profile | Local only, no telemetry, no network calls; export/delete commands |
| API keys (Phase 3) | Disclosure | `SecretStorage` only, never in settings, logs or save data |

**Out of scope:** defending against the learner themselves. The learner is the author of the code they run; tests measure learning, not adversarial integrity.

## 2. Code execution

### 2.1 Local process runner (default)
- `child_process.spawn` with `shell: false` and an argument array — no shell interpolation.
- Interpreter flags: `python -I -X utf8` (isolated mode: ignores `PYTHON*` env vars, user site-packages and the script directory on `sys.path`).
- **Minimal environment**: only `PATH`, `SYSTEMROOT`/`WINDIR`/`COMSPEC` (Windows), `TEMP`/`TMP`, `HOME`/`USERPROFILE`, `LANG`, plus `PYTHONIOENCODING=utf-8`, `PYTHONDONTWRITEBYTECODE=1`. Secrets in the parent environment (tokens, keys) are **not** passed through.
- `cwd` = the challenge's sandbox directory inside the extension's global storage.
- **Timeout** (default 10 s, max 60 s) → process tree killed (`taskkill /T /F` on Windows, process-group `SIGKILL` on POSIX).
- **Output cap** (1 MiB) → process killed, result marked truncated. The harness additionally caps captured output per test.
- **POSIX resource limits** inside the harness: `RLIMIT_AS` 1 GiB, `RLIMIT_CPU`, `RLIMIT_FSIZE` 16 MiB, `RLIMIT_NPROC` where supported. (Windows has no equivalent without native code — documented limitation; use Docker for strong isolation.)
- Cancellation: a new run or the Stop button aborts the previous run.

> The local runner gives the code the same rights as running it in your terminal. That is appropriate for **your own** learning code; it is *not* a sandbox for untrusted code.

**JavaScript (since 0.2.0)** uses the same runner and the same rules:
- Command: `<node> --max-old-space-size=512 runtime/node/ascend_harness.cjs --spec … --out …`. `<node>` is the configured `codeAscend.execution.nodePath` (machine scope), else `node` from the PATH, else VS Code's own executable with `ELECTRON_RUN_AS_NODE=1` (the only variable added to the minimal environment).
- `NODE_OPTIONS`, `NODE_PATH` and all other variables outside the allow-list are **not** passed, so nothing can inject `--require` hooks into the learner process.
- Syntax and quality checks run in the extension host by **parsing** (`acorn`) — learner code is never evaluated in the host.
- **TypeScript (since 0.3.0)** is type-checked in the host by the bundled TypeScript compiler and type-erased with ts-blank-space — both only *parse and analyse* source text; nothing is evaluated in the host. The erased JavaScript is written to a private temp folder and runs through exactly the same Node harness and process limits as JavaScript.
- **Test-writing missions (since 0.4.0)** run the learner's *test* code with the same process limits. The versions of the code under test (reference and mutants) are built-in content written to the private per-run temp folder (Docker: the `/out` mount) — never into the learner's mission folder — and each one is loaded fresh. Review and detective missions execute nothing at runtime: their snippets are only shown; their proof tests and evidence are verified at build time by `test:content`.
- **Multi-file missions (since 0.7.0):** a JavaScript mission's `require('./x')` is resolved by the harness itself — only files directly inside the mission folder, evaluated in the same sandbox context with the same limits; any other relative path is refused. Python sibling modules are imported from the mission folder (already on `sys.path`) and re-imported for every test.
- **Mission folder (since 0.7.0):** `codeAscend.missions.folder` is machine-scoped and a restricted configuration. CODE//ASCEND writes and deletes only inside its own `code-ascend-missions` subfolder of the chosen folder ("Delete all data" never touches the chosen folder itself); relative paths are ignored.
- **ES modules and TypeScript projects (since 0.8.0):** `import` / `export` are rewritten to the harness's own `require` by *parsing* (acorn) — nothing is evaluated in the host, and the rewritten copies are written to the private per-run temp folder, never over the learner's files. The resulting `require` calls go through the same mission-folder-only loader as above, so module syntax opens no new path to the host's modules or files. `import.meta` and dynamic `import()` are refused. TypeScript projects are type-checked as one in-memory program over a virtual directory: the compiler host serves only the mission's own files and the bundled declaration files and reads nothing else from disk.
- **Project export (since 0.8.0)** writes only into the folder the learner picks (a `code-ascend-<project>` subfolder) and asks before replacing files in an existing one. The generated tests run nothing during export; they are plain test files for the learner's own runner. The exported `package.json` has no dependencies; the TypeScript export lists `typescript` and `@types/node` as *optional* dev dependencies for `npm run typecheck` — nothing is installed unless the learner runs `npm install`.
- **Module loading (0.9.0):** the mission-folder `require` compares the **real** location of a file (`realpath`) with the real mission folder, so a symbolic link inside the folder cannot lead to a file outside it. Live bindings are implemented by rewriting the learner's own code (parsing only, nothing is evaluated in the host).
- **Lesson experiments (0.9.0):** a learner may edit a runnable lesson example and run it. The edited code (zod-validated text, at most 20 000 characters) goes through exactly the sandbox path — Workspace Trust gate, harness, process limits, scratch folder — and is never evaluated in the extension host. Its output is labelled "your version" and is not compared with the verified expected output.
- **Project export (0.9.0 additions):** file names must be plain names (the content schema already guarantees it; the generator checks again), and exporting a TypeScript project warns when the Node.js known to CODE//ASCEND cannot run it (older than 22.18, or only VS Code's built-in runtime).
- **Content stays inside its pack:** every file reference of a pack is resolved relative to the pack root and refused if it climbs out (`path escapes pack root`); mission file names cannot contain folders. Both are covered by `test/unit/securityRegression.test.ts`.
- The harness runs every test in a fresh `node:vm` context with a per-test timeout. `vm` provides state isolation and timeouts, **not** security; the process boundary above (or Docker) is the security boundary. Learner timers are tracked and cleared, and the harness exits explicitly so open handles cannot keep it alive.

**Java (unreleased, [ADR 0014](docs/adr/0014-java-as-a-fourth-language.md))** uses the same runner, the same minimal environment (so `JAVA_TOOL_OPTIONS` and similar are **not** passed) and the same process limits:
- Command: `<java> -Xmx512m -Xss8m -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Dfile.encoding=UTF-8 … runtime/java/AscendHarness.java --spec … --out …` (single-file source mode). `<java>` is `codeAscend.execution.javaPath` (machine scope, restricted), else `java` on the PATH, else `$JAVA_HOME/bin/java`; it must be a JDK 17+ with the `jdk.compiler` module. Detection runs `java -XshowSettings:properties --list-modules -version` — it executes nothing of the learner.
- Learner files are compiled **in memory** inside that separate JVM (nothing is written next to them) and loaded by a fresh class loader whose parent is the platform loader, so learner code cannot reach the harness classes. Nothing Java-related runs in the extension host.
- Every test runs on its own daemon thread with a timeout; captured output is capped; after a timeout the harness writes the result and halts the JVM, and the process runner's timeout and tree kill stay the outer boundary.
- Status: written and reviewed, **not yet executed** (no JDK on the development machine). No Java content ships until it is verified.

### 2.2 Docker runner (optional, `codeAscend.execution.sandbox = "docker"`)
`docker run --rm -i --network none --read-only --tmpfs /tmp:size=16m --memory 256m --memory-swap 256m --cpus 1 --pids-limit 64 --cap-drop ALL --security-opt no-new-privileges --user 65534:65534 -v <code>:/work:ro -v <harness>:/harness:ro -v <out>:/out <image> python -I -X utf8 /harness/ascend_harness.py …`
- Image configurable (`codeAscend.execution.dockerImage`, default `python:3.12-alpine`; for JavaScript `codeAscend.execution.nodeDockerImage`, default `node:22-alpine`, command `node --max-old-space-size=512 /harness/ascend_harness.cjs …`; for Java `codeAscend.execution.javaDockerImage`, default `eclipse-temurin:21-jdk`, command `java <same JVM flags> /harness/AscendHarness.java …`), never pulled silently: the user is told when a pull happens.
- Container killed on timeout (`docker kill`), named per run for cleanup.
- Status: implemented and unit-tested at the argument level; live verification requires a running Docker daemon (see ROADMAP).

### 2.3 Workspace Trust
- `capabilities.untrustedWorkspaces.supported = "limited"`. In Restricted Mode, lessons, quizzes and progress work; **code execution is disabled** with an explanation and a "Manage Workspace Trust" action.
- Execution-related settings are `machine` scope **and** listed in `restrictedConfigurations`.

## 3. Webview hardening
- CSP: `default-src 'none'; script-src 'nonce-…'; style-src ${cspSource}; font-src ${cspSource}; img-src ${cspSource} data:`.
- `localResourceRoots` limited to `dist/webview` and `media`.
- No remote resources; fonts are bundled.
- `enableCommandUris: false`; external links only through a host-side allow-list (`python.org`, `docs.python.org`, `code.visualstudio.com`).

## 4. Content packs
- Phase 1 loads only packs shipped inside the extension (`builtin` trust).
- The harness is part of the extension, not of content. Content supplies JSON data and (for built-in packs) Python expressions evaluated inside the learner's process.
- Phase 4 import design: packs are validated with the same schema; `external` trust forbids `setup`/`expr` test kinds unless the user explicitly consents **and** Docker sandboxing is active; packs can never ship extension code, webview code or harness code.

## 5. Data & privacy
- Save file: `globalStorage/save.json` (atomic write via temp file + rename, backup of the previous version as `save.backup.json`).
- No telemetry, no network requests in Phase 1.
- Commands: **Export Progress** (JSON), **Import Progress** (validated, confirmation), **Delete All Data** (modal confirmation; removes save file and challenge workspaces).

## 6. Supply chain and tooling
- The VSIX bundles everything it needs (`vsce package --no-dependencies`); `npm audit --omit=dev` reports **0** vulnerabilities (checked 2026-11-29, 0.8.0).
- `npm audit` lists 9 findings in **development-only** tooling (`@vscode/test-cli` → `mocha@11` → `serialize-javascript`, `glob`, `minimatch`, `diff`; `@vscode/vsce` → `minimatch`). None of these packages is part of the extension package; they run only on the developer's machine (or CI) for tests and packaging, never on untrusted input. Re-checked for 0.9.0: `@vscode/test-cli@0.0.15` is the latest release and still depends on mocha 11; forcing mocha 12 via `overrides` needs a full lockfile regeneration and is planned as a separate, fully tested change. Production dependencies: **0** findings. Details: [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) #8.
- npm blocks install scripts of dependencies that are not allow-listed (`esbuild`, `@vscode/vsce-sign`); build and packaging work without them.
- ESLint enforces the webview rules (no `dangerouslySetInnerHTML`, no `innerHTML`/`outerHTML`) and the layering (no `vscode` import outside `src/extension`) in the editor; `test/unit/architecture.test.ts` enforces the same in CI.
- The CI workflow (`.github/workflows/ci.yml`) has read-only repository permissions and runs only when started manually.

## 7. Reporting
Please report vulnerabilities privately to the maintainers instead of opening a public issue — see [SUPPORT.md](SUPPORT.md). While the repository is private, contact the owner directly.
