---
id: narrowing
title: Narrowing & Null Safety
skills: [ts.narrowing, ts.null-safety]
minutes: 12
summary: Turn wide types into precise ones with typeof, discriminated unions and type guards — and handle undefined before it crashes.
---

A value of type `string | number` could be either. Inside an `if` that checks the type, TypeScript **narrows** it:

```ts run
function format(value: string | number): string {
  if (typeof value === 'number') {
    return value.toFixed(1);
  }
  return value.trim();
}
console.log(format(3.14159), format('  ok  '));
```

```output
3.1 ok
```

After the `if` returns, TypeScript knows `value` can only be a `string`.

## Discriminated unions

Give each variant of a union a shared literal property — a *discriminant* such as `kind`. A `switch` on it narrows to exactly one variant:

```ts run
type GridEvent =
  | { kind: 'login'; user: string }
  | { kind: 'error'; code: number };

function summary(event: GridEvent): string {
  switch (event.kind) {
    case 'login':
      return `login by ${event.user}`;
    case 'error':
      return `error ${event.code}`;
  }
}
console.log(summary({ kind: 'login', user: 'ada' }));
console.log(summary({ kind: 'error', code: 503 }));
```

```output
login by ada
error 503
```

Inside `case 'login'`, only `event.user` exists; using `event.code` there would be a type error.

:::tip
For an **exhaustive** switch, add `default: { const unreachable: never = event; … }`. If someone adds a new variant later, that line stops compiling and points to every place that must handle it.
:::

## Null safety

In strict mode, `undefined` and `null` are separate types. A value that *might* be missing must be checked before use:

```ts
function firstWord(text: string | undefined): string {
  return text.split(' ')[0];
  // error TS18048: 'text' is possibly 'undefined'.
}
```

Narrow it first:

```ts run
function firstWord(text: string | undefined): string {
  if (text === undefined) {
    return '(none)';
  }
  return text.split(' ')[0] ?? '';
}
console.log(firstWord('core breach'), firstWord(undefined));
```

```output
core (none)
```

Many lookups return "maybe": `array.find(...)` gives `T | undefined`, `array.at(-1)` too. The checker makes you decide what happens when nothing is found.

## unknown and type guards

Data from outside (JSON, user input) has the type `unknown`: you must prove what it is before using it. A **type guard** is a function whose return type says what it proved:

```ts run
function isNumberList(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'number');
}
const data: unknown = JSON.parse('[1, 2, 3]');
if (isNumberList(data)) {
  console.log(data.reduce((a, b) => a + b, 0));
}
```

```output
6
```

:::warning
`any` is the opposite of `unknown`: it turns the checker off for that value — and for everything it touches. Several missions reject `any` on purpose.
:::

:::check
? Inside `if (typeof value === 'number') { … }` with `value: string | number`, what is the type of `value`?
- `string | number`
- [x] `number`
- `string`
- `unknown`
> The `typeof` check narrows the union to the matching member.
:::

:::check
? What does `routes.find((r) => r.id === id)` return in TypeScript?
- `Route`
- [x] `Route | undefined`
- `Route[]`
- `boolean`
> `find` returns `undefined` when nothing matches, and strict mode makes you handle that case.
:::

:::check
? Why prefer `unknown` over `any` for untrusted data?
- `unknown` is faster at runtime
- [x] `unknown` forces you to check the value before using it; `any` disables checking
- `any` is not allowed in TypeScript
- There is no difference
> With `unknown`, every use requires narrowing first — exactly what untrusted data needs.
:::
