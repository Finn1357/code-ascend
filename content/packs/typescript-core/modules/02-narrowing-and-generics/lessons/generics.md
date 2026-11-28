---
id: generics
title: Generics
skills: [ts.generics]
minutes: 10
summary: Write functions that work for any type without losing type information.
---

Some functions do not care *what* they hold — only *how* they handle it. A **type parameter** like `<T>` keeps the connection between input and output:

```ts run
function first<T>(items: T[]): T | undefined {
  return items[0];
}
const n = first([4, 5, 6]);
const s = first(['a', 'b']);
console.log(n, s, first([]));
```

```output
4 a undefined
```

`n` is typed `number | undefined` and `s` is `string | undefined` — TypeScript infers `T` from the argument. With `any` instead of `T`, both would be `any` and every later mistake would go unnoticed.

## Constraints

`K extends keyof T` limits a type parameter to the property names of `T`. Now the compiler knows exactly which keys are valid and what type each value has:

```ts run
function pluck<T, K extends keyof T>(items: T[], key: K): T[K][] {
  return items.map((item) => item[key]);
}
const drones = [
  { id: 'D-7', battery: 82 },
  { id: 'D-9', battery: 40 },
];
console.log(pluck(drones, 'id'));
console.log(pluck(drones, 'battery'));
```

```output
[ 'D-7', 'D-9' ]
[ 82, 40 ]
```

`pluck(drones, 'speed')` would not compile: `'speed'` is not a key of a drone.

## Record

`Record<K, V>` is an object type with keys of type `K` and values of type `V` — ideal for lookups and counters:

```ts run
const counts: Record<string, number> = {};
for (const sector of ['N7', 'S1', 'N7']) {
  counts[sector] = (counts[sector] ?? 0) + 1;
}
console.log(counts);
```

```output
{ N7: 2, S1: 1 }
```

:::check
? With `function first<T>(items: T[]): T | undefined`, what is the type of `first(['a', 'b'])`?
- `any`
- `T`
- [x] `string | undefined`
- `string[]`
> TypeScript infers `T = string` from the argument and fills it into the return type.
:::

:::check
? What does `K extends keyof T` mean?
- `K` must be a subclass of `T`
- [x] `K` must be one of the property names of `T`
- `K` and `T` are the same type
- `K` is optional
> `keyof T` is the union of `T`'s property names, and `extends` limits `K` to them.
:::

:::check
? Which type describes an object that maps sector names to counts?
- `number[]`
- `[string, number]`
- [x] `Record<string, number>`
- `string | number`
> `Record<string, number>` has string keys and number values.
:::
