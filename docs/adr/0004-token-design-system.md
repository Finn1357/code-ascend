# ADR 0004 — CSS token design system instead of Tailwind

**Context.** The brief asks for Tailwind "or a comparable design system" with eight themes, reduced motion and a strong, original identity.

**Decision.** A hand-written design system ("SIGNAL"): colour roles and scales as CSS custom properties (`tokens.css`, `themes.css`), component classes (`components.css`) and React components (`design/components.tsx`). Themes swap token sets via `data-theme`; *Minimal Professional* maps tokens to VS Code theme variables.

**Consequences.**
- Themes are a pure CSS concern; adding one is a token block plus a catalogue entry.
- No utility-class build step, smaller dependency surface.
- Designers must keep to the tokens — there is no linter enforcing it yet (roadmap).
