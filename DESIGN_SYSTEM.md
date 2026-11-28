# CODE//ASCEND — Design System ("SIGNAL")

**Direction:** Cyberpunk meets developer culture. Dark-first, OLED black, sharp geometry, terminal honesty, light glitch, high-quality micro-motion. Adult and precise, never childish or cluttered.

Source of truth: `src/webview/design/tokens.css` (tokens), `src/webview/design/themes.css` (theme token sets), `src/webview/design/components/*` (React components), `src/webview/design/base.css` (primitives & motion).

## 1. Principles

1. **Signal over noise.** One accent per surface does the talking. Glow is a highlight, not a texture.
2. **Terminal truth.** Real data looks like a terminal: monospace, `//` section markers, bracketed states `[LOCKED]`.
3. **Hierarchy by light.** Importance = brightness + glow, not size alone.
4. **Chamfered geometry.** Cards and buttons use clipped corners (`--ca-chamfer`) instead of soft rounding.
5. **Motion confirms, never blocks.** Every animation is < 600 ms (except the skippable intro) and disabled by reduced motion.

## 2. Tokens

### 2.1 Colour roles (per theme)

| Token | Role | Void (default) |
|---|---|---|
| `--ca-bg` | App background | `#000000` |
| `--ca-surface-1/2/3` | Elevation levels | `#07080b` / `#0d0f14` / `#151923` |
| `--ca-border` / `--ca-border-strong` | Hairlines, dividers | `#1c2130` / `#2b3245` |
| `--ca-text` | Primary text (≥ 15:1 on bg) | `#e8ecf4` |
| `--ca-text-muted` | Secondary text (≥ 6:1) | `#8f98ad` |
| `--ca-text-faint` | Decorative only (never sole carrier of info) | `#586176` |
| `--ca-accent` | Primary action, success, XP | `#39ff88` neon green |
| `--ca-accent-2` | Rare/epic, skill tree, boss | `#b46bff` electric purple |
| `--ca-accent-3` | Info, links, focus | `#22e5ff` cyber cyan |
| `--ca-danger` | Failing tests, boss HP | `#ff4070` |
| `--ca-warning` | Hints, caution | `#ffb547` |
| `--ca-on-accent` | Text on accent fills | `#00140a` |

All text/background pairs used for information meet **WCAG 2.1 AA** (4.5:1 normal, 3:1 large/UI). Colour is never the only state carrier: states also use icons and labels (`✓ PASSED`, `✗ FAILED`, `[LOCKED]`).

### 2.2 Typography

| Token | Value |
|---|---|
| `--ca-font-display` | `"Space Grotesk Variable"`, system-ui (bundled, SIL OFL) |
| `--ca-font-mono` | `"JetBrains Mono Variable"`, `var(--vscode-editor-font-family)`, monospace (bundled, SIL OFL) |
| Scale | `--ca-fs-xs 11px · sm 12px · md 13px · base 14px · lg 16px · xl 20px · 2xl 26px · 3xl 34px · hero 46px` |
| Headings | Display font, 600–700, uppercase for labels with `letter-spacing: .08em` |
| Body | Display font 400, line-height 1.6, max measure ~72ch |
| Code / data | Mono, tabular numerals |

Fonts are bundled (offline-first; no network fonts).

### 2.3 Space, shape, depth

- Spacing scale (4 px base): `--ca-s-1 … --ca-s-10` = 4, 8, 12, 16, 20, 24, 32, 40, 56, 72 px.
- Radius: `--ca-radius-sm 3px`, `--ca-radius 6px`. Chamfer: `--ca-chamfer 10px` (clip-path).
- Glow: `--ca-glow` = `0 0 0 1px color-mix(accent 40%), 0 0 24px -6px accent`.

### 2.4 Motion

| Token | Value | Use |
|---|---|---|
| `--ca-dur-1` | 120 ms | hover, press |
| `--ca-dur-2` | 220 ms | panels, toggles |
| `--ca-dur-3` | 380 ms | progress fills, card entrance |
| `--ca-dur-4` | 640 ms | reward bursts |
| `--ca-ease` | `cubic-bezier(.2,.8,.2,1)` | default |

**Reduced motion:** `data-motion="reduce"` (from the preference or `prefers-reduced-motion`) sets all durations to ~0, disables glitch, scanlines, background grid drift and the typing intro (lines appear instantly).

## 3. Themes

| Theme | Character | Unlock |
|---|---|---|
| **Void** | OLED black, neon green/purple/cyan | Default |
| **Minimal Professional** | Follows the active VS Code theme colours (works in light & high-contrast themes), no glow/glitch | Default — always available for accessibility |
| **Neon District** | Magenta & cyan city night | 2 Skill Points |
| **Midnight Protocol** | Deep blue, cold violet | 2 Skill Points |
| **Retro Terminal** | Amber phosphor, scanlines | Milestone: complete 5 lessons |
| **Matrix** | Green rain on black | Milestone: defeat a boss |
| **Arctic System** | Ice blue, white | Milestone: complete a project |
| **Blood Moon** | Crimson & ember | Milestone: 10 solo solves |

Unlock rules live in `src/core/themes/themes.ts`. Themes are cosmetic and never gate learning.

## 4. Components

| Component | Variants / notes |
|---|---|
| `Button` | `primary` (accent fill), `secondary` (outline), `ghost`, `danger`; `sm/md/lg`; loading state; always a real `<button>` |
| `Card` | `default`, `holo` (animated sheen on hover), `boss` (danger/purple frame), `locked` (desaturated + `[LOCKED]` tag) |
| `Tag` / `Badge` | difficulty `T1–T5`, type, skill chips, status |
| `ProgressBar` | `xp` (accent), `hp` (danger, segmented), `neutral`; `role="progressbar"` with `aria-valuenow` |
| `Ring` | circular progress for modules |
| `Stat` | label + big mono value |
| `SectionTitle` | `// SECTION` monospace label with hairline |
| `Terminal` | code/output block with header, copy button, optional run button |
| `GlitchText` | brand/hero text; pure CSS, disabled with reduced motion |
| `Modal` | focus-trapped dialog, `Esc` closes, returns focus |
| `Toast` | polite live region (`aria-live="polite"`) |
| `ChoiceCard` | onboarding option tiles; radio/checkbox semantics |
| `Icon` | in-house 24px stroke icon set (`src/webview/design/icons.tsx`), `aria-hidden` unless labelled |
| `Kbd` | keyboard hint |

## 5. Layout

- Command Center: 12-column responsive grid, collapses to 1 column under 720 px, sidebar mode is a single 100% column.
- Max content width 1280 px; reading views (lessons) max 760 px.
- Background: subtle grid + vignette layer (`.ca-backdrop`), static under reduced motion.

## 6. Accessibility checklist

- Full keyboard operation; visible focus ring (`--ca-accent-3`, 2 px offset) on every interactive element.
- Skip-to-content link; landmarks (`header`, `nav`, `main`).
- Skill tree: nodes are focusable buttons, arrow keys move between nodes, `+`/`-` zoom, `0` resets, details panel announces state.
- Live regions for test results and rewards; reward animations have text equivalents.
- Sound is **off by default**; all sounds are synthesised (WebAudio), short and non-essential.
- Minimal Professional theme inherits VS Code high-contrast colours.

## 7. Voice & copy

- Short, declarative, slightly dry. Second person. No exclamation-mark spam.
- System messages in caps sparingly: `SYSTEM RESTORED.`
- Never shame: failures are "debugging data".
- NEXUS personalities are defined in `src/core/nexus/lines.ts`; *Minimal Assistant* removes jokes entirely.
