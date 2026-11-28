# ADR 0006 — Runtime content loading

**Context.** Content could be compiled into a bundle at build time or loaded from the pack directories at runtime.

**Decision.** Packs are read and validated at runtime through an `FsLike` abstraction, lazily on first use (not during activation). The same loader runs in unit tests (in-memory FS), content tests (Node FS) and the browser preview (Vite glob import).

**Consequences.**
- One code path for built-in packs today and imported packs tomorrow.
- A broken item is reported as a content issue and skipped instead of breaking the whole course.
- Content quality is enforced by `npm run test:content` rather than by a build step.
