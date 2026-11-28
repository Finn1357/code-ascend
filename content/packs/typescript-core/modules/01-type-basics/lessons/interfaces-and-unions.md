---
id: interfaces-and-unions
title: Interfaces & Union Types
skills: [ts.objects, ts.unions]
minutes: 11
summary: Describe object shapes with interfaces and restrict values with union and literal types.
---

An **interface** describes the shape of an object: which properties it has and what types they hold. A `?` marks an optional property.

```ts run
interface Drone {
  id: string;
  battery: number;
  tags?: string[];
}
const scout: Drone = { id: 'D-7', battery: 82 };
const relay: Drone = { id: 'D-9', battery: 40, tags: ['relay'] };
console.log(scout.tags?.length ?? 0, relay.tags?.length ?? 0);
```

```output
0 1
```

Because `tags` is optional, its type is `string[] | undefined`. TypeScript makes you handle the missing case — here with `?.` and `??`.

## Type aliases and unions

`type` gives a name to any type. A **union** (`|`) means "one of these". Combined with **literal types**, you can allow exactly the values that make sense:

```ts run
type Status = 'online' | 'degraded' | 'offline';
type Reading = number | string;
function report(status: Status, value: Reading): string {
  return `${status}: ${value}`;
}
console.log(report('online', 98));
console.log(report('degraded', 'n/a'));
```

```output
online: 98
degraded: n/a
```

A typo is caught immediately:

```ts
report('broken', 1);
// error TS2345: Argument of type '"broken"' is not assignable to parameter of type 'Status'.
```

:::tip
Prefer unions of string literals over `enum`. They need no runtime code, read naturally and are what CODE//ASCEND missions use — `enum` is rejected because missions use erasable syntax only.
:::

## readonly

`readonly` properties can be set when the object is created, but never changed afterwards:

```ts run
interface Config {
  readonly host: string;
  port: number;
}
const config: Config = { host: 'grid.local', port: 80 };
config.port = 8080;
console.log(config.host, config.port);
```

```output
grid.local 8080
```

Writing `config.host = 'other'` would be a type error (TS2540).

:::check
? Given `interface Drone { id: string; tags?: string[] }`, what is the type of `drone.tags`?
- `string[]`
- [x] `string[] | undefined`
- `any`
- `string`
> Optional properties may be missing, so their type includes `undefined`.
:::

:::check
? `type Dir = 'up' | 'down'; const d: Dir = 'left';` — what happens?
- `d` becomes `'up'`
- It compiles; unions are only hints
- [x] A type error: `'left'` is not one of the allowed values
- A runtime error
> A union of literals allows exactly the listed values.
:::

:::check
? Which statement about `readonly` is true?
- It makes the whole object immutable at runtime
- [x] The type checker rejects assignments to that property after creation
- It only works on arrays
- It turns the property into a constant expression
> `readonly` is a compile-time rule. Like all types, it is erased at runtime.
:::
