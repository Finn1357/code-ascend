---
id: hello-runtime
title: Hello, Runtime
skills: [js.syntax, js.variables]
minutes: 8
summary: Print with console.log, store values with const and let, and ask a value for its type.
---

JavaScript runs in every browser — and, thanks to Node.js, on servers, in build tools and right here in your editor. Its most important debugging tool is one line long:

```js run
console.log('CODE//ASCEND online');
console.log('Signal strength:', 87);
console.log(2 + 3 * 4);
```

```output
CODE//ASCEND online
Signal strength: 87
14
```

`console.log` prints all of its arguments, separated by one space. Statements end with a semicolon — JavaScript can often guess where they belong, but writing them yourself avoids surprises.

## const and let

A variable is a name for a value. Use `const` when the name always points to the same value, and `let` when you need to reassign it.

```js run
const callsign = 'Ada';
let level = 1;
level = level + 1;
console.log(callsign, 'reached level', level);
```

```output
Ada reached level 2
```

:::tip
Start with `const`. Switch to `let` only when the code really has to reassign. Code whose variables rarely change is much easier to follow.
:::

:::warning
Older tutorials use `var`. It ignores block boundaries and causes subtle bugs. You will not need it in CODE//ASCEND missions — some of them even check that you avoid it.
:::

## Types

Every value has a type, and `typeof` tells you which one.

```js run
console.log(typeof 42);
console.log(typeof 3.14);
console.log(typeof 'grid');
console.log(typeof true);
let pending;
console.log(typeof pending);
```

```output
number
number
string
boolean
undefined
```

JavaScript has a single `number` type for whole numbers and decimals. A variable that was declared but never given a value holds `undefined`.

:::nexus
Mission files run as plain scripts in Node.js. The tests find your functions by name, so you never need `export` or `module.exports`.
:::

:::check
? What does `console.log('Level', 3 + 4)` print?
- Level 3 + 4
- [x] Level 7
- Level7
- An error
> `3 + 4` is evaluated first, then `console.log` prints both arguments separated by one space.
:::

:::check
? Which declaration lets you assign a new value later?
- `const score = 0;`
- [x] `let score = 0;`
- Both
- Neither
> A `const` binding can never be reassigned. `let` can.
:::

:::check
? What is `typeof 10.5`?
- `"float"`
- `"decimal"`
- [x] `"number"`
- `"integer"`
> JavaScript has one numeric type, `number`, for whole and fractional values alike.
:::
