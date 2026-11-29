# CODE//ASCEND — Game Design

The game layer exists to make **real skill growth visible and satisfying**. It is tuned in `src/core/progression/*`, `src/core/achievements/definitions.ts` and `src/core/learning/*`; this document is the design contract for those files.

## 1. Two separate progress axes

| Axis | Measures | Earned by | Shown as |
|---|---|---|---|
| **Progress** (XP → Level → Rank, Skill Points, themes) | Effort, activity, persistence | Solving, debugging, reviewing, completing — each exactly once | XP bar, level, rank badge, cosmetic unlocks |
| **Competence** (per skill, 0–5) | *Evidence* of ability | How a skill was demonstrated (with help, alone, in a new context) | Skill tree node rings, competence labels, mastery |

The UI never presents XP as competence. Ranks are the only place they meet: a rank requires **both** a level and a competence gate.

## 2. XP economy

### 2.1 Sources (all idempotent — see §2.3)

| Event | XP | Ledger key |
|---|---|---|
| Lesson completed (all checks answered correctly) | 20 | `lesson:<id>` |
| Challenge solved, by difficulty T1–T5 | 40 / 70 / 110 / 160 / 230 | `solve:<id>` |
| …predict-output & quiz | 50 % of the above | `solve:<id>` |
| Solo bonus (no hints, no solution reveal) | +50 % of base | `solo:<id>` |
| Grit bonus (solved after ≥ 3 failing runs — overcoming difficulty is rewarded) | +15 | `grit:<id>` |
| Bonus objective (e.g. "no explicit loop") | as authored, default 25 | `bonus:<id>:<bonusId>` |
| Boss defeated | 350 | `solve:<id>` |
| Boss stage cleared (first time) | 60 | `stage:<id>:<stage>` |
| Project milestone completed | 80 | `stage:<id>:<milestone>` |
| Project completed | 300 | `solve:<id>` |
| Memory Sync session (spaced review) | 15, max once per day | `review:<YYYY-MM-DD>` |
| Daily Challenge (voluntary) | +20 on top, once per day | `daily:<YYYY-MM-DD>` |
| Code Review / Debugging Detective / Test Writing solved | like a code mission of that difficulty | `solve:<id>` (+ `solo:<id>`) |
| Speed Run finished (first time per mission) | 15 — new records give **no** XP | `speedrun:<id>` |
| Nightmare cleared (first time per mission) | 40 % of the mission's base XP | `nightmare:<id>` |
| Weekly Ops objective (optional, 3 per week) | 25 | `weekly:<YYYY-Www>:<objective>` |
| All Weekly Ops of a week | +50 | `weekly:<YYYY-Www>:all` |

**What does *not* give XP:** running code, opening things, sandbox mode, re-solving solved challenges, quiz retries, clicking.

### 2.2 Why these sources
The brief asks to reward debugging, independent problem solving, refactoring, passing tests, clean code, finished projects, review and overcoming difficulty. Mapping:
debugging → `fix-bug` challenges + Bug Hunter; independence → solo bonus + competence; refactoring/clean code → refactor challenges with AST quality checks + bonus objectives; tests → solve; projects → milestones; review → Memory Sync; difficulty → grit bonus + hardest-solo personal best.

### 2.3 Anti-farming
Every grant is a ledger entry `{ key, amount, reason, at }`. `grant()` ignores keys that already exist. Daily-type keys are bucketed by local date. Total XP = Σ ledger. Consequence: XP cannot be farmed by repetition, and the ledger is a transparent audit trail (exported with the save file).

## 3. Levels, ranks, skill points

- XP to go from level *L* to *L+1*: `100 + 40·(L−1)`. Cumulative XP for level *L*: `100(L−1) + 20(L−1)(L−2)`.
- The Phase 1 Python path (all content, solo) yields ≈ 5 000 XP ≈ level 14.
- **Skill Points**: 1 per level gained (`level − 1`), spent on cosmetic theme unlocks. They never gate learning.

| Rank | Min level | Competence gate |
|---|---|---|
| Initiate | 1 | — |
| Script Runner | 4 | 1 skill at *Independent* |
| Code Hunter | 8 | 4 skills at *Independent* |
| System Breaker | 13 | 1 boss defeated |
| Architect | 20 | 1 project completed and 10 skills *Independent* |
| Code Phantom | 28 | 3 bosses defeated and 15 skills *Independent* |
| Cyber Overlord | 36 | Bosses defeated in 2 language packs |
| The Singularity | 45 | 3 projects completed and 25 skills *Mastered* |

The rank is the highest one whose level **and** gate are met; the UI shows exactly what is missing for the next rank. Prestige levels are planned for Phase 5 (optional, cosmetic).

## 4. Competence model (learning science)

| Level | Name | Evidence |
|---|---|---|
| 0 | Unknown | — |
| 1 | Seen | Opened a lesson for the skill |
| 2 | Understood | Completed the lesson's retrieval checks, or answered a quiz/predict-output correctly |
| 3 | Assisted | Solved a code challenge using hints or after revealing the solution |
| 4 | Independent | Solved a code challenge with no hints and no reveal |
| 5 | Transfer | Solved a boss, project or `transfer`-flagged challenge solo, applying the skill in a new context |

- A skill's level is the **maximum** evidence ever recorded. Evidence is never removed (no punishment for breaks or failed reviews).
- **Mastered** (skill tree state) = level ≥ 4 and (level 5 **or** ≥ 2 successful spaced reviews).
- Recommendations use competence, not XP: e.g. skills stuck at *Assisted* get recap suggestions.

### 4.1 Spaced repetition — Memory Sync

Since 0.6.0 a session (max. 5 items) mixes retrieval questions with up to two **code-reading items** ("What does this code print?") built from lesson examples whose output is verified by the content tests. A wrong answer never lowers competence; it only schedules the skill sooner.
- Skills enter the schedule at *Understood*. Leitner boxes with intervals **1, 3, 7, 16, 35 days**.
- A session draws up to 5 retrieval questions (lesson checks + quiz questions) from due skills.
- Correct → next box. Wrong → box 0 (due tomorrow). Never reduces competence or XP.
- Reviews are always optional and shown as "Memory Sync available", never as overdue debt.

## 5. Challenge design rules

- Each challenge teaches **one primary skill** (`skills[0]`) and may exercise others.
- Briefing (factual) is mandatory; story is optional and hidden in factual mode.
- Visible tests teach; hidden tests check generalisation and edge cases and come with a non-spoiling hint.
- Hints have 3 tiers: **Nudge** (where to look) → **Approach** (how to think) → **Blueprint** (near-code). Using hints is never penalised in XP base — it only forgoes the solo bonus.
- The solution can be revealed after at least one run (confirmation dialog explains the trade-off). Explanation is shown after solving.
- Timers are never default. Speed Run (since 0.4.0) is the only timed mode: optional, on missions already solved, against the learner's own record only. Nightmare has no timer — it removes help instead (no hints, no test details, no solution). See [ADR 0009](docs/adr/0009-modes-and-new-mission-types.md).
- Multiple correct solutions must pass — tests check behaviour, not text.

## 6. Boss Battles

A boss is a single file with several defects and gaps, tested in **stages** (test groups). Example **THE CORRUPTED CORE**:

| Stage | Goal | HP weight |
|---|---|---|
| 1 · Stabilize | Fix three planted bugs | 40 % |
| 2 · Rebuild | Implement two missing functions | 35 % |
| 3 · Purge | Survive hidden edge-case tests | 25 % |

- HP = 1000 × share of failing weight in the **last real test run**. No simulated damage.
- Stage clears grant XP once; final defeat triggers the victory sequence and a **result analysis**: per-skill tests passed, hints used, runs, time.
- Bosses are replayable (the file can be reset), fair (all requirements are in the briefing) and give transfer evidence.

## 7. Projects

Guided projects are staged like bosses but **sequential**: milestone *n+1* is tested once milestone *n* passes. Completing a project adds a **Portfolio** entry and enables "Export to folder" so the learner can put it in their own Git repository. Phase 1 ships **NEON MARKET** (shop & cart system, 4 milestones).

Since 0.8.0 projects come in **tiers** that differ in how much help they give (ADR 0011): *guided* (Neon Market), *semi-guided* (The Blackout Protocol — prepared architecture, two hints, most checks hidden), *independent* (Crew Ledger — specification, sample data and acceptance criteria only, no hints) and *capstone* (Signal Archive, Dispatch Board). A finished project exports as a standalone project with its own tests.

## 7a. Operation chains (since 0.9.0)

An operation is a module whose missions tell **one story with a technical thread**: in *Operation Blackout* the parser of mission 1 produces the data that mission 2 decodes, mission 3 repairs the planner that mission 4 restarts, mission 5 rebuilds the network, and the semi-guided finale writes the report. Rules:

- every mission stays playable on its own — only skill nodes gate content, never the chain;
- the story is short (an intro, an outro, one line per mission) and serves the task;
- progress is shown as "systems restored", the finale is a real project, and completing every mission earns *Lights On*.

## 8. Motivation engine — ethics first

| Mechanic | How it respects the learner |
|---|---|
| Next Objective | Always explains *why* it is recommended |
| One More Challenge | Offered after success with an equally prominent "Good place to stop" summary; never auto-starts |
| Daily Challenge | Voluntary, small bonus, no streak pressure, no penalty for skipping |
| Activity | Default shows "active days this week"; a streak counter is **opt-in** and never shows loss messages |
| Comeback Mode | ≥ 7 days away → "Welcome back, Operator. Your progress is right where you left it." + optional refresher |
| Notifications | None. The extension never interrupts you outside its own UI |
| Rewards | No loot boxes, no randomised rewards, no scarcity timers, no purchases |
| Quick session (0.9.0) | One sensible next step for about 5, 15, 30 minutes or an hour+, from the content's own estimates. **No timer**, no countdown, nothing lost for taking longer; it says honestly when the rest of a course is still locked |
| What you can do now (0.9.0) | Progress is shown as **capabilities** — the latest competence levels with what the skill lets you do — not as points |

## 8a. Weekly Ops and specialisations (since 0.5.0)

- **Weekly Ops** are suggestions: three objectives per ISO week, picked only from what the learner can do now, progress derived from real activity. There is **no weekly streak** and a skipped week is never mentioned. Weekly XP is settled as its own reward right after the action that completed it ([ADR 0010](docs/adr/0010-weekly-ops-and-specializations.md)).
- **Specialisations** are a voluntary focus per course. They change what is *recommended*, never what is *allowed*. *Specialist* is earned through competence (all nodes of an area at Independent), not XP.

## 9. Achievements (Phase 1 set)

Defined in `src/core/achievements/definitions.ts`. Achievements whose content is not installed (e.g. *Polyglot*, *Git Happens*) are hidden rather than shown as impossible.

| Achievement | Condition |
|---|---|
| Hello, World | Run your first program |
| It Works on My Machine | Pass your first challenge |
| Bug Hunter | Fix 10 bugs (bugs counted per fix-bug challenge and boss stage) |
| Loop Lord | Loops at *Independent* |
| Exception Handler | Exceptions at *Independent* |
| No Copy, No Paste | Solve a T2+ challenge without hints or solution reveal (based only on these signals — pasting is not assumed to be cheating) |
| Spaghetti Exterminator | Pass a refactor challenge including all quality checks |
| Core Breach | Defeat your first boss |
| The Architect | Complete your first project |
| The Final Boss | Complete an entire learning path |
| Rise Again | Return after 7+ days away |
| Persistence Protocol | Solve a challenge after 5+ failing runs |
| RTFM | Complete 5 lessons |
| Oracle | 5 predict-the-output challenges right on the first try |
| Memory Sync | Complete your first review session |
| Clean Sweep | Solve every challenge of a module solo |
| Overachiever | Complete 5 bonus objectives |
| *Hidden* ×4 | Easter eggs — discover them |

## 10. NEXUS (Phase 1: scripted)

Five personalities — Professional Mentor, Friendly Companion, Cyberpunk Operator (default), Sarcastic Hacker, Minimal Assistant — each with lines for: welcome, comeback, first run, test pass, test fail, syntax error, timeout, hint, boss stage, boss defeat, level up, idle stop. NEXUS can be turned off entirely. Sarcasm targets code, never the person.
