---
id: strings-and-templates
title: Strings & Template Literals
skills: [js.strings]
minutes: 9
summary: Work with text using string methods, build messages with template literals and avoid surprise conversions.
---

Strings are text in quotes — single `'…'` or double `"…"`, both work. They come with useful methods:

```js run
const name = 'neon';
console.log(name.length);
console.log(name.toUpperCase());
console.log(name[0]);
console.log(name.slice(1, 3));
```

```output
4
NEON
n
eo
```

`slice(start, end)` returns the characters from `start` up to — but not including — `end`. Strings never change in place: every method returns a **new** string.

## Template literals

Backticks create a *template literal*. Anything inside `${…}` is evaluated and inserted:

```js run
const operator = 'Ada';
const level = 7;
console.log(`Operator ${operator} // level ${level}`);
console.log(`Next: ${level + 1}`);
```

```output
Operator Ada // level 7
Next: 8
```

## Cleaning up input

Text from users and files is messy. Three methods you will use constantly:

```js run
const raw = '  grid-7  ';
console.log(raw.trim());
console.log(raw.trim().includes('grid'));
console.log('5'.padStart(3, '0'));
```

```output
grid-7
true
005
```

## Implicit conversion

`+` with a string **concatenates**; the other arithmetic operators convert to numbers:

```js run
console.log('7' + 3);
console.log('7' - 3);
console.log(Number('7') + 3);
```

```output
73
4
10
```

:::warning
`'7' + 3` is `'73'`, not `10`. When text should be a number, convert it explicitly with `Number(...)` before you calculate.
:::

:::check
? What does `` `${2 + 2} units` `` evaluate to?
- `"${2 + 2} units"`
- [x] `"4 units"`
- `"2 + 2 units"`
- An error
> Expressions inside `${…}` are evaluated, and the result is inserted into the string.
:::

:::check
? What is `'abc'.slice(0, 2)`?
- `"abc"`
- [x] `"ab"`
- `"bc"`
- `"a"`
> The end index is excluded: characters 0 and 1.
:::

:::check
? What does `'4' + 2` produce?
- `6`
- [x] `"42"`
- `"6"`
- `NaN`
> With a string on one side, `+` concatenates text.
:::
