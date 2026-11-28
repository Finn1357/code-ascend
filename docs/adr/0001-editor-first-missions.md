# ADR 0001 — Editor-first missions

**Context.** Learners need a place to write code. Options: an embedded editor (Monaco/CodeMirror) inside the webview, or the real VS Code editor.

**Decision.** Mission files are materialised in the extension's global storage and opened in the real editor (column 1); the Command Center sits beside it (column 2). Tests run from the panel, the editor-title ▶ button or `Ctrl+Alt+Enter`. Errors become real editor diagnostics.

**Consequences.**
- Learners practise with the real tool: IntelliSense, linters, the Python extension, keybindings — "become a developer", not "use a quiz app".
- No heavy editor bundle in the webview; CSP stays strict.
- Files live in global storage, which is not obvious to find. Mitigated by "Open in editor" buttons and the project export; a configurable workspace folder is on the roadmap.
