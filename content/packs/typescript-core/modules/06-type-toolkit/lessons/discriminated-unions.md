---
id: discriminated-unions
title: Discriminated Unions & never
skills: [ts.discriminated, ts.narrowing]
minutes: 14
summary: Model "one of several shapes" with a tag, let switch narrow each case, and let never prove that no case is forgotten.
---

A station event is either a ship docking, an alarm, or a shutdown — and each kind carries different data. A **discriminated union** models exactly that: several object types, each with a literal **tag** property (here `kind`) that tells them apart.

## The tag narrows everything else

```ts run
type StationEvent =
  | { kind: 'dock'; ship: string }
  | { kind: 'alarm'; zone: string; level: 1 | 2 | 3 }
  | { kind: 'shutdown' };

function describeEvent(event: StationEvent): string {
  switch (event.kind) {
    case 'dock':
      return `docked: ${event.ship}`;
    case 'alarm':
      return `alarm L${event.level} in ${event.zone}`;
    case 'shutdown':
      return 'station shutting down';
    default: {
      const unreachable: never = event;
      return unreachable;
    }
  }
}

console.log(describeEvent({ kind: 'dock', ship: 'Nomad' }));
console.log(describeEvent({ kind: 'alarm', zone: 'lab', level: 3 }));
console.log(describeEvent({ kind: 'shutdown' }));
```

```output
docked: Nomad
alarm L3 in lab
station shutting down
```

Inside `case 'alarm':` TypeScript knows that `event` is the alarm shape — `event.level` is allowed there and nowhere else. Accessing `event.ship` in that branch is a type error.

## never: the proof that nothing is missing

:::breakdown
```ts
default: { const unreachable: never = event; return unreachable; }
```
- `default:` — every value that no `case` handled ends up here.
- `never` — the type with **no** values at all.
- `= event;` — after all cases, `event` has been narrowed to nothing, so assigning it to `never` is fine …
- `return unreachable;` — … and this line can never run. Its only job is to make the checker look.
:::

Now add a fourth kind, `{ kind: 'quarantine'; deck: number }`, and forget the `case`. The program no longer compiles:

```text
TS2322: Type '{ kind: "quarantine"; deck: number; }' is not assignable to type 'never'.
```

The error names exactly the case you forgot. A plain `default: return 'unknown event'` would have compiled — and silently shown "unknown event" in production.

Many code bases wrap the trick in a helper:

```ts run
function assertNever(value: never): never {
  throw new Error(`unexpected value: ${JSON.stringify(value)}`);
}

type Light = { state: 'on'; level: number } | { state: 'off' };
function brightness(light: Light): number {
  switch (light.state) {
    case 'on':
      return light.level;
    case 'off':
      return 0;
    default:
      return assertNever(light);
  }
}
console.log(brightness({ state: 'on', level: 7 }), brightness({ state: 'off' }));
```

```output
7 0
```

## Where you meet them

Events and messages (`{ type: 'login' } | { type: 'logout' }`), states of a request (`loading | ok | error`), results of an operation (`{ ok: true, value } | { ok: false, error }` — the next lesson), and every `switch` over a "kind" in a real code base.

## Common mistakes

:::mistake
**A tag of type `string`.** `{ kind: string; ship?: string }` cannot be narrowed: every property has to be optional, and nothing tells the checker which ones belong together. The tag must be a **literal** (`kind: 'dock'`) in every member of the union.
:::

:::mistake
**A catch-all `default`.** `default: return 'unknown'` turns every *future* kind into a silent fallback. Use the `never` check (or `assertNever`) so that a new kind breaks the build instead of the product.
:::

:::check
? In `case 'alarm':` of the switch above, which property access is a type error?
- `event.kind`
- `event.level`
- [x] `event.ship`
- `event.zone`
> Inside the alarm case `event` is narrowed to the alarm shape, which has no `ship`.
:::

:::check
? Why does `const unreachable: never = event;` turn a forgotten case into a compile error?
- `never` is a runtime check
- [x] after the handled cases, a forgotten kind is still left in the type of `event`, and that kind is not assignable to `never`
- `switch` statements require a default
- `never` makes every case optional
> Narrowing removes each handled kind from the type. Only when every kind is handled is `event` of type `never` — otherwise the remaining kind causes the error.
:::
