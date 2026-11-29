---
id: closures-and-scope
title: Scope & Closures
skills: [js.closures, js.functions]
minutes: 14
summary: Where a variable is visible, how long it lives — and how functions remember the variables around them.
---

Every variable lives in a **scope**: the block, function or module where it was declared. Code can read variables from its own scope and from every scope around it — never the other way round. One consequence is so useful that it has its own name: a function **remembers** the variables of the scope it was created in, even after that scope has finished. That is a **closure**.

## Scope

```js run
const ship = 'Nomad';           // module scope
function launch() {
  const fuel = 80;              // function scope
  if (fuel > 50) {
    const mode = 'burn';        // block scope
    console.log(ship, fuel, mode);
  }
  console.log(typeof mode);
}
launch();
console.log(typeof fuel);
```

```output
Nomad 80 burn
undefined
undefined
```

`let` and `const` live in the nearest `{ … }` block. Outside of it they do not exist — `typeof` says `"undefined"` instead of throwing.

## Closures

```js run
function makeCounter(label) {
  let count = 0;
  return function next() {
    count += 1;
    return `${label} #${count}`;
  };
}
const ticket = makeCounter('TICKET');
const order = makeCounter('ORDER');
console.log(ticket(), ticket(), order(), ticket());
```

```output
TICKET #1 TICKET #2 ORDER #1 TICKET #3
```

:::breakdown
```js
function makeCounter(label) { let count = 0; return () => `${label} #${++count}`; }
```
- `makeCounter(label)` — a **factory**: a function that builds and returns another function.
- `let count = 0;` — a variable of this one call. Every call of `makeCounter` creates a new `count`.
- `return () =>` — the returned arrow function is created *inside* the call, so it can see `label` and `count` …
- `++count` — … and keeps using them after `makeCounter` has returned. That memory is the closure.
:::

Each call of `makeCounter` gets its **own** `count` — `ticket` and `order` never share a number. The variable is also private: no code outside can change it except through `next()`.

## Where closures are everywhere

- **Callbacks** — `items.filter((item) => item.price < limit)` uses `limit` from the outer function.
- **Factories and private state** — counters, rate limiters, caches.
- **Configuration** — `const greet = makeGreeter('Hi')` captures `'Hi'` once.

```js run
function makeLimiter(max) {
  const seen = [];
  return (now) => {
    while (seen.length && now - seen[0] >= 1000) seen.shift();
    if (seen.length >= max) return false;
    seen.push(now);
    return true;
  };
}
const allow = makeLimiter(2);
console.log([0, 100, 200, 1100].map(allow));
```

```output
[ true, true, false, true ]
```

:::try
Press **Experiment** and change the limit to `3`, or add a call at `1250`. Can you predict each `true` / `false` before you run it?
:::

## Common mistakes

:::mistake
**`var` in a loop.** `var` ignores blocks: a loop with `var i` has **one** `i` for all iterations, so every callback created in the loop sees its final value. `let i` creates a fresh `i` per iteration — which is what you almost always want.
:::

```js run
const withVar = [];
for (var i = 0; i < 3; i++) withVar.push(() => i);
const withLet = [];
for (let j = 0; j < 3; j++) withLet.push(() => j);
console.log(withVar.map((f) => f()), withLet.map((f) => f()));
```

```output
[ 3, 3, 3 ] [ 0, 1, 2 ]
```

:::mistake
**Shared state by accident.** A variable declared *outside* the factory is shared by every function the factory creates: two counters suddenly count together. State that belongs to one instance must be declared **inside** the factory call.
:::

:::check
? `const a = makeCounter('A'); const b = makeCounter('B'); a(); a(); b();` — what does `b()` return the next time?
- `'B #4'`
- [x] `'B #2'`
- `'B #1'`
- `'A #3'`
> Each call of `makeCounter` creates its own `count`. `b` has been called once, so the next call returns `#2`.
:::

:::check
? Why do all callbacks in `for (var i = 0; i < 3; i++) fns.push(() => i)` return `3`?
- Arrow functions copy values when they are created
- [x] There is only one `i` for the whole loop, and it is 3 when the callbacks run
- `push` converts the functions to numbers
- `var` cannot be used in loops
> Closures keep the *variable*, not its value at creation time. With `var` all iterations share one variable; `let` gives each iteration its own.
:::
