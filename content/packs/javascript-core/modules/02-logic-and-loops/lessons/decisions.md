---
id: decisions
title: Decisions & Equality
skills: [js.conditionals]
minutes: 10
summary: Branch with if / else if / else, compare with === and know which values count as false.
---

`if` runs a block only when its condition is true. Add `else if` and `else` for more branches — the first matching branch wins.

```js run
const clearance = 3;
if (clearance >= 5) {
  console.log('Core access');
} else if (clearance >= 2) {
  console.log('Lab access');
} else {
  console.log('Lobby only');
}
```

```output
Lab access
```

## === versus ==

JavaScript has two equality operators. `===` (strict) compares value **and** type. `==` (loose) converts types first — with results that surprise everyone:

```js run
console.log(1 === 1);
console.log('1' === 1);
console.log('1' == 1);
console.log(0 == '');
```

```output
true
false
true
true
```

:::warning
Always use `===` and `!==`. Loose equality is the source of countless bugs — several missions check for it.
:::

## Truthy and falsy

Conditions do not need a boolean. JavaScript treats exactly these values as false: `false`, `0`, `''`, `null`, `undefined` and `NaN`. Everything else is *truthy* — including `'off'`, `'0'` and empty arrays.

```js run
console.log(Boolean(0), Boolean(''), Boolean(null), Boolean(undefined));
console.log(Boolean('off'), Boolean(42), Boolean([]));
```

```output
false false false false
true true true
```

## Logical operators and the ternary

`&&` (and), `||` (or) and `!` (not) combine conditions. `condition ? a : b` picks one of two values in a single expression.

```js run
const online = true;
const shield = 0;
console.log(online && shield > 0);
console.log(shield || 'no shield');
console.log(online ? 'ONLINE' : 'OFFLINE');
```

```output
false
no shield
ONLINE
```

`shield || 'no shield'` returns the right side because `0` is falsy. When `0` is a valid value, use `??` instead — it only falls back for `null` and `undefined`.

:::check
? Which comparison is `true`?
- `'5' === 5`
- [x] `5 === 5`
- `'5' !== '5'`
- `null === undefined`
> `===` needs the same type and the same value. Only `5 === 5` satisfies both.
:::

:::check
? Which of these values are falsy? Select all that apply.
- [x] `0`
- `'0'`
- [x] `''`
- `[]`
> Only `0` and the empty string `''` are falsy here. `'0'` is a non-empty string and `[]` is an object — both truthy.
:::

:::check
? What does `0 ?? 10` evaluate to?
- `10`
- [x] `0`
- `null`
- `false`
> `??` only falls back when the left side is `null` or `undefined`. `0` is kept.
:::
