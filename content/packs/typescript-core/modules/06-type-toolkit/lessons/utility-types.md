---
id: utility-types
title: Utility Types & Readonly
skills: [ts.utility-types, ts.generics]
minutes: 14
summary: Derive new types from existing ones — Partial, Pick, Omit, Record, Readonly, keyof and as const — instead of copying them by hand.
---

A `Crew` type describes a crew member. An update form only sends *some* fields. A crew card shows only the name and rank. You could write three interfaces by hand — and keep them in sync forever. **Utility types** derive the new types from the one you already have, so a change to `Crew` flows into all of them.

## Partial, Pick, Omit

```ts run
interface Crew {
  id: string;
  name: string;
  rank: number;
  tags: string[];
}
type CrewPatch = Partial<Omit<Crew, 'id'>>;
type CrewCard = Pick<Crew, 'name' | 'rank'>;

const ada: Crew = { id: 'c1', name: 'Ada', rank: 3, tags: ['pilot'] };
const patch: CrewPatch = { rank: 4 };
const promoted: Crew = { ...ada, ...patch };
const card: CrewCard = { name: promoted.name, rank: promoted.rank };
console.log(promoted.rank, card);
```

```output
4 { name: 'Ada', rank: 4 }
```

:::breakdown
```ts
type CrewPatch = Partial<Omit<Crew, 'id'>>;
```
- `type CrewPatch =` — a **type alias**: a name for a type that is computed from others.
- `Omit<Crew,` — start from `Crew` and leave out some properties …
- `'id'` — … namely `id`. The id of a crew member must never be patched.
- `Partial<` — then make every remaining property **optional**: a patch may contain any of them, or none.
:::

| Utility | Result |
|---|---|
| `Partial<T>` | every property optional |
| `Required<T>` | every property required |
| `Pick<T, K>` | only the properties `K` |
| `Omit<T, K>` | every property except `K` |
| `Record<K, V>` | an object with keys `K` and values `V` |
| `Readonly<T>` | every property read-only (one level deep) |

## Record and keyof

```ts run
type Shift = 'day' | 'night';
const staffing: Record<Shift, number> = { day: 6, night: 2 };

const LEVELS = { low: 1, mid: 2, high: 3 } as const;
type Level = keyof typeof LEVELS;

function weight(level: Level): number {
  return LEVELS[level];
}
console.log(staffing.night, weight('mid'));
```

```output
2 2
```

`Record<Shift, number>` forces an entry for **every** shift — forget `night` and the checker complains. `keyof typeof LEVELS` turns the keys of a real object into a union type (`'low' | 'mid' | 'high'`), so the type and the data can never drift apart. `as const` makes the object's values exact literals and read-only.

## Readonly

```ts run
const roster: readonly string[] = ['kai', 'ada'];
const sorted = [...roster].sort();
console.log(sorted, roster);
```

```output
[ 'ada', 'kai' ] [ 'kai', 'ada' ]
```

A `readonly` array has no `push`, `sort` or `splice` — the checker stops `roster.sort()` with *"Property 'sort' does not exist on type 'readonly string[]'"*. Copy first, then change the copy.

:::try
Press **Experiment** on the block above and write `roster.push('ix')`. Run it: the type check stops the run — that is the point of `readonly`.
:::

## Common mistakes

:::mistake
**Readonly is shallow.** `Readonly<Ship>` protects `ship.crew` from being *replaced*, but `ship.crew.push('x')` still works when `crew` is a normal array. Mark nested arrays and objects as `readonly` too (`readonly crew: readonly string[]`) when the whole structure must stay unchanged.
:::

:::mistake
**`Omit` does not check the keys.** `Omit<Crew, 'idd'>` compiles without complaint — it simply removes nothing, so `id` is still there. `Pick` does check its keys. When you omit, double-check the spelling, or derive the key from the type: `Omit<Crew, keyof Pick<Crew, 'id'>>`.
:::

:::mistake
**`Partial` everywhere.** A function that takes `Partial<Crew>` accepts `{}`. Use `Partial` for patches and options — not for data that must be complete.
:::

:::check
? Which type allows `{ name: 'Kai' }` but not `{ id: 'c2' }`?
- `Partial<Crew>`
- [x] `Partial<Omit<Crew, 'id'>>`
- `Pick<Crew, 'name'>`
- `Readonly<Crew>`
> `Omit` removes `id`, `Partial` makes the rest optional. `Pick<Crew, 'name'>` would also refuse `id` — but it requires `name`, and allows nothing else.
:::

:::check
? `const roster: readonly string[] = ['a'];` — which line compiles?
- `roster.push('b');`
- `roster[0] = 'b';`
- [x] `const next = [...roster, 'b'];`
- `roster.sort();`
> A readonly array cannot be changed in place. Building a new array from it is always allowed.
:::
