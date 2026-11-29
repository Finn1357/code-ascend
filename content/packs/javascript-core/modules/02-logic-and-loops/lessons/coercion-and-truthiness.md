---
id: coercion-and-truthiness
title: Coercion & Truthiness
skills: [js.coercion, js.conditionals]
minutes: 13
summary: How JavaScript converts values on its own — and how to convert them yourself, on purpose.
---

JavaScript rarely refuses an operation. Ask it to add a number to a string, compare text with a number or put an empty list into an `if`, and it **converts** one of the values first. That automatic conversion is called **coercion**. It makes quick scripts easy — and produces some of the most confusing bugs in the language.

## Three operators, three rules

```js run
console.log('5' + 2);
console.log('5' - 2);
console.log('5' * '2');
console.log(true + 1);
console.log([] + []);
console.log('3' > '12', 3 > 12);
```

```output
52
3
10
2

true false
```

- `+` with **any** string on one side joins text: `'5' + 2` is `"52"`.
- `-`, `*`, `/` only work on numbers, so they convert both sides to numbers: `'5' - 2` is `3`.
- Comparing two strings compares them **alphabetically**, character by character: `'3' > '12'` because `'3'` comes after `'1'`.

## Truthy and falsy

Every value counts as `true` or `false` when it is used as a condition. Only a handful are **falsy** — everything else is truthy:

| Falsy | Surprisingly truthy |
|---|---|
| `false`, `0`, `-0`, `0n` | `'0'`, `'false'` |
| `''` (empty string) | `' '` (a space) |
| `null`, `undefined`, `NaN` | `[]`, `{}` |

```js run
const samples = [['0', 0], ["'0'", '0'], ["''", ''], ["' '", ' '], ['[]', []], ['null', null], ['NaN', NaN]];
for (const [label, value] of samples) {
  console.log(label, value ? 'truthy' : 'falsy');
}
```

```output
0 falsy
'0' truthy
'' falsy
' ' truthy
[] truthy
null falsy
NaN falsy
```

## `||` versus `??`

`a || b` takes `b` whenever `a` is **falsy**. `a ?? b` takes `b` only when `a` is `null` or `undefined`. The difference matters as soon as `0` or `''` are valid values:

```js run
const settings = { volume: 0, name: '' };
console.log(settings.volume || 50, settings.volume ?? 50);
console.log(settings.name || 'anon', settings.name ?? 'anon');
console.log(settings.missing || 'default', settings.missing ?? 'default');
```

```output
50 0
anon 
default default
```

:::breakdown
```js
const volume = settings.volume ?? 50;
```
- `settings.volume` — the value you want to use, possibly missing.
- `??` — the **nullish coalescing** operator: fall back only for `null` or `undefined`.
- `50` — the default. A real `0` stays `0`; with `||` it would become `50`.
:::

## Convert on purpose

When a value comes from outside — a form, a URL, a file — convert it **explicitly** and check the result:

```js run
console.log(Number('42'), Number('42px'), Number(''), Number(' 7 '));
console.log(parseInt('42px', 10), parseFloat('3.5 kg'));
console.log(String(42), Boolean('false'));
console.log(Number.isNaN(Number('abc')));
```

```output
42 NaN 0 7
42 3.5
42 true
true
```

`Number()` is strict (anything that is not a whole number text becomes `NaN` — except the empty string, which becomes `0`!). `parseInt` reads digits until the first non-digit and stops. Neither is "right" — choose the rule your data needs, and **check for `NaN`** with `Number.isNaN`.

:::try
Press **Experiment** on the block above and convert `'0x1A'`, `'1e3'` and `'12,5'` with both `Number` and `parseFloat`. Which of them would you accept from a form field?
:::

## Common mistakes

:::mistake
**`==` instead of `===`.** `0 == ''`, `0 == '0'` and `null == undefined` are all `true`, because `==` coerces before it compares. `===` compares value **and** type and never converts. Use `===` everywhere; the only common exception is `value == null`, which deliberately matches `null` and `undefined`.
:::

:::mistake
**Adding numbers that are really strings.** Values from a form are strings, so `price + tax` with `price = '10'` gives `"102"`, not `12`. Convert at the border: `const price = Number(input)` — then the rest of the code works with real numbers.
:::

:::mistake
**`NaN === NaN` is `false`.** `NaN` is the only value that is not equal to itself, so `if (x === NaN)` is never true. Test it with `Number.isNaN(x)`.
:::

:::check
? What is `'7' - '2' + '1'`?
- `6`
- [x] `"51"`
- `"721"`
- `NaN`
> `'7' - '2'` is the number `5` (minus converts to numbers). Then `5 + '1'` has a string on one side, so it joins: `"51"`.
:::

:::check
? `settings.retries` may be `0`, which means "never retry". Which line keeps that `0`?
- `const retries = settings.retries || 3;`
- [x] `const retries = settings.retries ?? 3;`
- `const retries = settings.retries && 3;`
- `const retries = !!settings.retries;`
> `??` only replaces `null` and `undefined`. `||` would turn the valid `0` into `3`.
:::

:::check
? Which value is **truthy**?
- `0`
- `''`
- `null`
- [x] `'0'`
> `'0'` is a non-empty string, and every non-empty string is truthy — even `'0'` and `'false'`.
:::
