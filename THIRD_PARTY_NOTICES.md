# Third-party notices

CODE//ASCEND bundles the following third-party components in its VSIX.

| Component | License | Use |
|---|---|---|
| React, React DOM | MIT © Meta Platforms, Inc. and affiliates | Webview UI |
| Zod | MIT © Colin McDonnell | Schema validation (extension host) |
| acorn | MIT © Marijn Haverbeke and contributors | Parsing learner JavaScript for syntax and quality checks (extension host, since 0.2.0) |
| TypeScript | Apache License 2.0 © Microsoft Corporation | Type checking learner TypeScript; compiler and ES `lib.*.d.ts` files in `dist/ts/` (since 0.3.0). License text: `dist/ts/TYPESCRIPT-LICENSE.txt` |
| ts-blank-space | Apache License 2.0 © Bloomberg Finance L.P. | Position-preserving type erasure of learner TypeScript (bundled in `dist/ts/ts-tools.js`, since 0.3.0) |
| Space Grotesk (via @fontsource-variable/space-grotesk) | SIL Open Font License 1.1 © The Space Grotesk Project Authors | Display / UI font |
| JetBrains Mono (via @fontsource-variable/jetbrains-mono) | SIL Open Font License 1.1 © The JetBrains Mono Project Authors | Monospace font |

The SIL Open Font License 1.1 is available at <https://openfontlicense.org>. The Apache License 2.0 is available at <https://www.apache.org/licenses/LICENSE-2.0>. Fonts are bundled unmodified for offline use; TypeScript's declaration files are copied unmodified.

Build-time-only tools (esbuild, Vite, Vitest, @vscode/vsce, @vscode/test-cli) are not shipped in the VSIX.
