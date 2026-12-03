---
id: intersection-types
title: Intersection Types
skills: [ts.intersections, ts.unions]
minutes: 12
summary: A & B describes values that are both A and B — combining interfaces, adding fields with generics, and why & and | feel the wrong way round.
---

A union `A | B` describes a value that is **one of** several types. An **intersection** `A & B` describes a value that is **both at once**: it has every property of `A` and every property of `B`. Intersections let you build a type from smaller pieces instead of repeating fields.

```ts run
interface Named {
  name: string;
}
interface Ranked {
  rank: number;
}
type Officer = Named & Ranked;

const nova: Officer = { name: 'NOVA', rank: 3 };

function withTimestamp<T extends object>(value: T, at: string): T & { at: string } {
  return { ...value, at };
}

const logged = withTimestamp(nova, '2077-01-15');
console.log(logged.name, logged.rank, logged.at);

function describe(person: Named | Ranked): string {
  return 'name' in person ? `named ${person.name}` : `rank ${person.rank}`;
}
console.log(describe(nova), describe({ rank: 2 }));
```

```output
NOVA 3 2077-01-15
named NOVA rank 2
```

:::breakdown
```ts
function withTimestamp<T extends object>(value: T, at: string): T & { at: string } {
```
- `<T extends object>` — works for any object type; `T` is the caller's exact type.
- `T & { at: string }` — the result keeps **everything** `T` had and adds `at`. The caller still sees `name` and `rank` on the result.
:::

## & versus |

| | `Named \| Ranked` (union) | `Named & Ranked` (intersection) |
|---|---|---|
| A value must have | the fields of **one** of them | the fields of **both** |
| Without narrowing you may use | only what both have in common | everything from both |
| Typical use | "this or that" inputs | combining roles, adding fields |

It feels backwards at first: the *union* of two types has *fewer* usable properties (only the shared ones), and the *intersection* has *more*. Think in values, not properties — a union allows more kinds of values, an intersection fewer, and fewer kinds of values means each value is known to have more.

:::mistake
**Intersecting conflicting properties.** `{ id: string } & { id: number }` asks for an `id` that is a string **and** a number at once. No value can be both, so `id` becomes `never` — and no object of that type can ever be created. When two types disagree about a property, use `Omit` on one of them first: `Omit<A, 'id'> & B`.
:::

:::try
Press **Experiment** and give `describe` an `Officer`, then a plain `{ name: 'ORION' }`. Which branch runs for each — and why is an `Officer` accepted at all?
:::

:::check
? `type Pilot = { name: string } & { ship: string };` — which value is a `Pilot`?
- `{ name: 'NOVA' }`
- `{ ship: 'Nomad' }`
- [x] `{ name: 'NOVA', ship: 'Nomad' }`
- any of them
> An intersection needs everything from both sides: a name **and** a ship.
:::
