---
id: result-types
title: Result Types
skills: [ts.result, ts.discriminated]
minutes: 13
summary: Type-safe error handling — return success or failure as a value the caller cannot ignore, and chain results without nested ifs.
---

`throw` is invisible in a function's type: `parsePort(raw: string): number` does not say that it might throw, so nothing forces the caller to handle it. For **expected** failures — invalid input, a missing setting, a rejected request — many TypeScript code bases return the failure as a value instead: a **Result**.

## Success or failure — as a type

```ts run
type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

function parsePort(raw: string): Result<number> {
  const port = Number(raw);
  if (raw.trim() === '' || !Number.isInteger(port)) return fail(`"${raw}" is not a whole number`);
  if (port < 1 || port > 65535) return fail(`${port} is out of range`);
  return ok(port);
}

for (const raw of ['8080', 'http', '70000']) {
  const result = parsePort(raw);
  console.log(result.ok ? `port ${result.value}` : `error: ${result.error}`);
}
```

```output
port 8080
error: "http" is not a whole number
error: 70000 is out of range
```

:::breakdown
```ts
type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };
```
- `Result<T,` — generic over the success type `T` …
- `E = string>` — … and the error type `E`, which defaults to `string`.
- `{ ok: true; value: T }` — the success shape: the tag `ok` is the literal `true`, and only this shape has a `value`.
- `{ ok: false; error: E }` — the failure shape: only it has an `error`.
:::

`result.value` does not compile until you have checked `result.ok` — the checker **forces** you to look at the failure. That is the whole point.

## Chaining without nested ifs

Small helpers keep the happy path readable: `map` transforms a success and passes a failure through unchanged.

```ts run
type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function map<T, U>(result: Result<T>, transform: (value: T) => U): Result<U> {
  return result.ok ? { ok: true, value: transform(result.value) } : result;
}

const port: Result<number> = { ok: true, value: 8080 };
const broken: Result<number> = { ok: false, error: 'port missing' };
console.log(map(port, (p) => `relay.local:${p}`));
console.log(map(broken, (p) => `relay.local:${p}`));
```

```output
{ ok: true, value: 'relay.local:8080' }
{ ok: false, error: 'port missing' }
```

In the failure branch `result` is narrowed to `{ ok: false; error: string }`, which fits *any* `Result<U>` — so it can be returned as it is.

## Result or throw?

- **Result** for failures the caller is expected to handle: validation, parsing, "not found".
- **throw** for bugs and the truly unexpected: a broken invariant, a programming error. Those should stop the program loudly.

## Common mistakes

:::mistake
**Reading `value` without checking `ok`.** `parsePort(raw).value` is a type error: *"Property 'value' does not exist on type 'Result<number>'"*. Check first — `if (!result.ok) return result;` — and from then on `result.value` is a `number`.
:::

:::mistake
**Results that throw anyway.** A function that returns `Result` but still throws on some inputs gives the caller two error paths to handle. Inside a Result-returning function, catch the exceptions you expect (`JSON.parse`, `Number`) and turn them into failures.
:::

:::check
? `const r: Result<number> = parsePort(input);` — which line compiles?
- `console.log(r.value + 1);`
- [x] `if (r.ok) console.log(r.value + 1);`
- `console.log(r.error.length);`
- `if (r) console.log(r.value);`
> Only after checking the tag does TypeScript know which shape `r` has. `if (r)` is always true — an object is truthy.
:::

:::check
? When is `throw` the better choice than a Result?
- for every invalid user input
- [x] for a programming error that should never happen, such as a broken invariant
- whenever a function can fail
- never — Results replace exceptions
> Expected failures belong in the type; bugs should fail loudly.
:::
