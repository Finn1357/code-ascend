# Support

## Something does not work

1. Run **CODE//ASCEND: Re-detect Runtimes (Python, Node.js)** — most "cannot run" problems are a missing or changed runtime. Python missions need Python ≥ 3.9; JavaScript and TypeScript work with VS Code's built-in Node.
2. Code does not run at all? The workspace must be **trusted** (Restricted Mode disables execution by design — see [SECURITY.md](SECURITY.md)).
3. A test result looks wrong? Open the mission's output panel: CODE//ASCEND shows the real call, the expected and the actual value. Results are never simulated.
4. Your progress lives only on your machine. **CODE//ASCEND: Export Progress…** makes a backup before you experiment.

## Reporting a bug

While the repository is private, report bugs to the repository owner. Once it is public, use the repository's issue tracker. Please include:

- CODE//ASCEND version (Extensions view) and VS Code version
- operating system, Python/Node version (shown on the runtime status card)
- the mission id and what you expected vs. what happened
- the text of the error message, if any

Do **not** attach your save file publicly — it contains your callsign and learning history. Never post API keys (relevant from Phase 3 on).

## Security issues

Report them privately — see [SECURITY.md](SECURITY.md) §7. Please do not open a public issue for vulnerabilities.

## Questions about learning content

Hints (three tiers per mission), the lesson linked from each mission and the Memory Sync review are built in. Content ideas and mistakes in missions are welcome as bug reports — see [CONTENT_BACKLOG.md](CONTENT_BACKLOG.md) for what is planned.
