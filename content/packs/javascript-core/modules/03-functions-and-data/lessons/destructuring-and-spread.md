---
id: destructuring-and-spread
title: Destructuring, Spread & Rest
skills: [js.destructuring, js.objects]
minutes: 13
summary: Unpack objects and arrays in one line, copy and merge them with spread, and collect the rest.
---

Real data comes in objects and arrays — a crew member, a list of readings, a config. Three pieces of syntax make working with them short and clear: **destructuring** unpacks values into variables, **spread** (`...`) copies them into a new object or array, and **rest** (also `...`) collects what is left.

## Destructuring

```js run
const pilot = { name: 'Nova', rank: 3, ship: { id: 'X-7' } };
const { name, rank } = pilot;
console.log(name, rank);

const { ship: { id: shipId }, callsign = 'none' } = pilot;
console.log(shipId, callsign);

const [first, , third = 'n/a'] = ['alpha', 'beta'];
console.log(first, third);
```

```output
Nova 3
X-7 none
alpha n/a
```

:::breakdown
```js
const { ship: { id: shipId }, callsign = 'none' } = pilot;
```
- `const {` — destructuring: the left side has the *shape* of the object you read from.
- `ship:` — read the property `ship` …
- `{ id: shipId }` — … and destructure it again: its `id` goes into a new variable called `shipId`.
- `callsign = 'none'` — a **default**: used when the property is `undefined` (missing).
- `= pilot;` — the object being unpacked.
:::

Destructuring works directly in function parameters — the most common use:

```js run
function badge({ name, rank = 1 }) {
  return `${name.toUpperCase()} · R${rank}`;
}
console.log(badge({ name: 'kai' }), badge({ name: 'ix', rank: 4 }));
```

```output
KAI · R1 IX · R4
```

## Spread: copy and merge

`...` in an object or array **literal** copies the entries of another one. Later entries win:

```js run
const defaults = { volume: 5, theme: 'void', alerts: true };
const saved = { volume: 0, theme: 'neon' };
const settings = { ...defaults, ...saved };
console.log(settings);

const queue = ['a', 'b'];
const longer = [...queue, 'c'];
console.log(queue, longer);
```

```output
{ volume: 0, theme: 'neon', alerts: true }
[ 'a', 'b' ] [ 'a', 'b', 'c' ]
```

Spread makes a **shallow** copy: the top level is new, nested objects are shared.

```js run
const original = { id: 1, tags: ['x'] };
const copy = { ...original };
copy.id = 2;
copy.tags.push('y');
console.log(original.id, original.tags);
```

```output
1 [ 'x', 'y' ]
```

## Rest: collect what is left

```js run
const { id, ...details } = { id: 7, name: 'Vex', rank: 2 };
console.log(id, details);

function total(label, ...amounts) {
  return `${label}: ${amounts.reduce((sum, n) => sum + n, 0)}`;
}
console.log(total('fuel', 10, 20, 5));
```

```output
7 { name: 'Vex', rank: 2 }
fuel: 35
```

Same three dots, two jobs: **spread** on the right side (or in a call) expands, **rest** on the left side (or in parameters) collects.

## Common mistakes

:::mistake
**Expecting a deep copy.** `{ ...original }` copies the first level only. Changing `copy.tags.push('y')` changes `original.tags` too, because both point to the same array. Copy nested data explicitly (`tags: [...original.tags]`) or use `structuredClone(original)`.
:::

:::mistake
**Defaults do not replace `null`.** `const { rank = 1 } = { rank: null }` keeps `null` — defaults only apply to `undefined`. Use `rank ?? 1` afterwards when `null` should fall back too.
:::

:::mistake
**Order in a merge.** `{ ...saved, ...defaults }` lets the defaults overwrite what the user saved. The object listed **last** wins.
:::

:::check
? `const { a = 1, b = 2 } = { a: undefined, b: null };` — what are `a` and `b`?
- `1` and `2`
- [x] `1` and `null`
- `undefined` and `null`
- `undefined` and `2`
> Defaults apply only when the value is `undefined`. `null` is a real value.
:::

:::check
? `const merged = { ...{ x: 1, y: 1 }, ...{ y: 2 } };` — what is `merged.y`?
- `1`
- [x] `2`
- `[1, 2]`
- an error
> Later spreads overwrite earlier ones.
:::
