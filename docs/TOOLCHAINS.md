# Toolchains — what to install for which course

CODE//ASCEND runs your code with **real** interpreters and compilers on your machine. Lessons and quizzes work without them; running code needs the toolchain of the course. Only install what you need. After installing, run **CODE//ASCEND: Re-detect Runtimes** (or restart VS Code) so the extension finds the new toolchain.

Download only from the official pages below. On Windows, `winget` (built into current Windows versions) installs the same packages from the command line; check the exact version with `winget show <id>` before installing.

Last checked: 2026-12-03.

## Courses that exist today

| Course | You need | Official download | Windows (`winget`) | Check it |
|---|---|---|---|---|
| Python — *Genesis Protocol* | Python **3.9+** | [python.org/downloads](https://www.python.org/downloads/) | `winget install Python.Python.3.13` (any 3.9+ works) | `python --version` |
| JavaScript — *Neon Runtime* | nothing (VS Code's built-in Node is used); optional Node.js **18+** | [nodejs.org](https://nodejs.org/) | `winget install OpenJS.NodeJS.LTS` | `node --version` |
| TypeScript — *Type Grid* | nothing (the compiler ships with the extension) | — | — | — |
| Java — *Iron Protocol* (**in preparation**, not playable yet) | a **JDK 17+** (a JRE is not enough — the compiler is needed). Recommended: Eclipse Temurin 25 or 21 (both LTS) | [adoptium.net — Temurin](https://adoptium.net/temurin/releases/) · [installation guide](https://adoptium.net/installation) | `winget install EclipseAdoptium.Temurin.25.JDK` (or `…Temurin.21.JDK`) | `java -version` and `javac -version` |

How Java is found: setting `codeAscend.execution.javaPath` → `java` on the PATH → `%JAVA_HOME%\bin\java`. The Temurin installer can set `JAVA_HOME` and the PATH for you (enable both options in the installer).

## Planned courses (Phase 4, not implemented yet)

These toolchains are needed **to develop and verify** the next courses — every expected output of a course comes from a real run, so a course cannot be finished without its toolchain. Learners will need the same toolchain later.

| Language | You need | Official download | Windows (`winget`) | Check it |
|---|---|---|---|---|
| C# | **.NET SDK** 10 (LTS). The .NET 3.1 *runtime* that may already be installed is not enough — the SDK contains the compiler | [dotnet.microsoft.com/download](https://dotnet.microsoft.com/download) · [.NET 10](https://dotnet.microsoft.com/en-us/download/dotnet/10.0) | `winget install Microsoft.DotNet.SDK.10` | `dotnet --list-sdks` |
| Go | **Go** (current stable release) | [go.dev/dl](https://go.dev/dl/) | `winget install -e --id GoLang.Go` (not `Golang.Go-Unstable`) | `go version` |
| Rust | **rustup** (installs `rustc` and `cargo`). On Windows it needs the **Microsoft C++ Build Tools** with the workload *Desktop development with C++* — the installer offers them, or install them first | [rust-lang.org/tools/install](https://rust-lang.org/tools/install) · [rustup on Windows](https://rust-lang.github.io/rustup/installation/windows-msvc.html) · [C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) | `winget install Rustlang.Rustup` | `rustc --version` and `cargo --version` |
| C / C++ | a compiler: **GCC via MSYS2** (simplest, free) or the **MSVC Build Tools** (also used by Rust) | [msys2.org](https://www.msys2.org/) · [MinGW-w64 via MSYS2](https://www.mingw-w64.org/getting-started/msys2/) | `winget install MSYS2.MSYS2`, then in the *MSYS2 UCRT64* terminal: `pacman -S mingw-w64-ucrt-x86_64-gcc` and add `C:\msys64\ucrt64\bin` to the PATH | `gcc --version` and `g++ --version` |

Licence note: the Microsoft C++ Build Tools are covered by the Visual Studio licence terms — for individuals and open-source work the free Community licence usually applies; organisations should check the terms. MSYS2/GCC has no such restriction.

## Optional: Docker sandbox

`codeAscend.execution.sandbox: "docker"` runs every program in a container (default images: `python:3.12-alpine`, `node:22-alpine`, `eclipse-temurin:21-jdk`). It needs **Docker Desktop** with a **running** Docker engine: [docs.docker.com/desktop](https://docs.docker.com/desktop/) · `winget install Docker.DockerDesktop` · check with `docker info`. The default process sandbox needs no Docker.

## For contributors

- `ASCEND_PYTHON`, `ASCEND_JAVA` point the test suite at a specific interpreter or JDK (`ASCEND_JAVA=C:\path\to\jdk\bin\java.exe`).
- Without a toolchain, the tests of that language **skip** with a message; `npm run drafts:test` instead **fails**, because a draft course may only be published after real runs.
- The Java course draft becomes playable with: `npm run drafts:fill` → review the diff → `npm run drafts:test` → move `content/drafts/java-core` to `content/packs/`.
