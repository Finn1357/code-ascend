---
id: functions-and-arrays
title: Functions & Array Methods
skills: [js.functions, js.arrays]
minutes: 12
summary: Write functions and arrow functions, then transform arrays with map, filter and reduce instead of manual loops.
---

A function packages logic under a name. Parameters can have default values, and `return` hands a result back to the caller. Arrow functions are a compact way to write small functions.

```js run
function shield(base, bonus = 0) {
  return base + bonus;
}
const double = (x) => x * 2;
console.log(shield(10));
console.log(shield(10, 5));
console.log(double(shield(1, 2)));
```

```output
10
15
6
```

`(x) => x * 2` returns its expression automatically. With curly braces — `(x) => { ... }` — you need an explicit `return` again.

## The missing return

A function without `return` gives back `undefined`. This is the most common reason for "my function does nothing":

```js run
function broken(x) {
  x * 2;
}
console.log(broken(4));
```

```output
undefined
```

## map, filter, reduce

Arrays come with methods that take a function and apply it to every element — no index juggling, no off-by-one errors.

- `filter(fn)` keeps the elements for which `fn` returns something truthy.
- `map(fn)` turns every element into something new.
- `reduce(fn, start)` combines all elements into one value.

```js run
const charges = [12, 48, 7, 90];
const strong = charges.filter((c) => c >= 40);
const labels = strong.map((c) => `${c}%`);
const total = charges.reduce((sum, c) => sum + c, 0);
console.log(strong);
console.log(labels);
console.log(total);
```

```output
[ 48, 90 ]
[ '48%', '90%' ]
157
```

None of these methods change the original array — they return a new one (or a single value for `reduce`).

## Searching

```js run
const crew = ['Ada', 'Lin', 'Nyx'];
console.log(crew.includes('Lin'));
console.log(crew.find((n) => n.startsWith('N')));
console.log(crew.join(' + '));
```

```output
true
Nyx
Ada + Lin + Nyx
```

:::tip
Read a chain like `items.filter(...).map(...)` from left to right: "take the items, keep these, turn them into that". It describes *what* you want instead of *how* to loop.
:::

:::check
? What does `[1, 2, 3].map((n) => n * 10)` return?
- `60`
- [x] `[10, 20, 30]`
- `[1, 2, 3]`
- `undefined`
> `map` returns a new array with the function applied to every element.
:::

:::check
? What is `[5, 8, 2].filter((n) => n > 4)`?
- `[5, 8, 2]`
- `[2]`
- [x] `[5, 8]`
- `true`
> `filter` keeps the elements for which the condition is true.
:::

:::check
? A function body contains `const result = a + b;` but no `return`. What does calling it produce?
- `a + b`
- `null`
- [x] `undefined`
- An error
> Without `return`, every function call evaluates to `undefined`.
:::
