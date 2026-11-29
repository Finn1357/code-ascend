---
id: modules-and-types
title: Modules & import type
skills: [ts.modules, ts.objects]
minutes: 12
summary: Share types between files, mark type-only imports and understand why Node needs it — the rules behind every multi-file TypeScript mission.
---

TypeScript modules work exactly like JavaScript modules — `export`, `import`, relative paths — with one addition: some exports are **types**. A type exists only for the checker. When TypeScript code runs, the types are erased, and an import that only brought types must disappear with them.

## Exporting types

Interfaces and type aliases are exported like any declaration:

```ts run
export type Priority = 'low' | 'normal' | 'critical';

export interface Job {
  id: string;
  priority: Priority;
}

export function label(job: Job): string {
  return `${job.id} [${job.priority.toUpperCase()}]`;
}

console.log(label({ id: 'R1', priority: 'critical' }));
```

```output
R1 [CRITICAL]
```

## Importing types: `import type`

In another file, a type-only import is marked with `type`:

```ts
// board.ts
import type { Job, Priority } from './types.ts';
import { parseJob } from './validate.ts';

const RANK: Record<Priority, number> = { critical: 0, normal: 1, low: 2 };
```

:::breakdown
```ts
import { type Job, parseJob } from './validate.ts';
```
- `type Job` — an **inline type modifier**: only this name is a type, the rest of the import is real code.
- `parseJob` — a value (a function) — it exists at run time, so it stays in the import.
- `'./validate.ts'` — TypeScript files import each other **with** the `.ts` extension, exactly as Node runs them.
:::

Why the marker? Node runs `.ts` files by **stripping the types** — it deletes every annotation, interface and `import type`, and runs what is left. It does not look into other files to find out whether `Job` is a type. An import marked with `type` is guaranteed to be removable; an unmarked `import { Job }` would be kept, and Node would stop: *"does not provide an export named 'Job'"*, because at run time there is no `Job`.

CODE//ASCEND checks with the same rules (`verbatimModuleSyntax`), so the editor tells you before anything runs:

```text
TS1484: 'Job' is a type and must be imported using a type-only import when 'verbatimModuleSyntax' is enabled.
```

## Only erasable syntax

Type stripping can only *delete* text, never generate code. Everything that is pure type information can be erased; a few older TypeScript features generate JavaScript and are therefore rejected (`erasableSyntaxOnly`):

| Instead of | Use |
|---|---|
| `enum Mode { On, Off }` | `type Mode = 'on' \| 'off'` or a `const` object |
| `namespace Grid { … }` | a module (a file) |
| `constructor(private id: string)` | declare the field, assign it in the constructor |

```ts run
const MODE = { on: 'on', off: 'off' } as const;
type Mode = (typeof MODE)[keyof typeof MODE];

function toggle(mode: Mode): Mode {
  return mode === MODE.on ? MODE.off : MODE.on;
}
console.log(toggle('on'), toggle(MODE.off));
```

```output
off on
```

## Common mistakes

:::mistake
**A type import without `type`.** `import { Job } from './types.ts'` compiles in many older setups and breaks in Node. The fix is mechanical: `import type { Job }` — or `import { type Job, parseJob }` when the same line also imports values.
:::

:::mistake
**`.js` instead of `.ts`.** Some tutorials write `from './types.js'` in TypeScript files (an older convention for compiled output). TypeScript missions and Node's type stripping use the real file name: `'./types.ts'`.
:::

:::mistake
**Exporting a type and using it as a value.** `export interface Job {}` and then `if (x instanceof Job)` — interfaces vanish at run time, so there is nothing to test against. Check the *shape* instead (`typeof x.id === 'string'`), ideally in a type guard.
:::

:::check
? `board.ts` needs the interface `Job` and the function `parseJob` from `validate.ts`. Which import works under Node's type stripping?
- `import { Job, parseJob } from './validate.ts'`
- [x] `import { type Job, parseJob } from './validate.ts'`
- `import type { Job, parseJob } from './validate.ts'`
- `import { Job } from './validate.ts'; import { parseJob } from './validate.ts'`
> `type` marks exactly the names that are types. `import type { Job, parseJob }` would erase `parseJob` too — and then the function is missing at run time.
:::

:::check
? Why does CODE//ASCEND reject `enum` in missions?
- Enums are slower than unions
- [x] An enum generates JavaScript, and type stripping can only remove text
- Enums are deprecated in TypeScript
- Enums cannot be exported
> `enum` is not pure type information: it creates an object at run time. Unions or `as const` objects say the same thing and erase cleanly.
:::
