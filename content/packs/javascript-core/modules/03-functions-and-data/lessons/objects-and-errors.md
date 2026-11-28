---
id: objects-and-errors
title: Objects, References & Errors
skills: [js.objects, js.errors]
minutes: 14
summary: Model data with objects, copy them on purpose, throw and catch errors, and parse JSON safely.
---

An object groups named values — *properties*. Read them with a dot, change them, add new ones:

```js run
const drone = { id: 'D-7', battery: 82, tags: ['scout'] };
console.log(drone.id, drone.battery);
drone.battery -= 10;
drone.status = 'patrol';
console.log(drone);
```

```output
D-7 82
{ id: 'D-7', battery: 72, tags: [ 'scout' ], status: 'patrol' }
```

## Destructuring and spread

Destructuring pulls properties into variables. Spread (`...`) copies properties into a new object — later properties win.

```js run
const drone = { id: 'D-7', battery: 82 };
const { id, battery } = drone;
const charged = { ...drone, battery: 100 };
console.log(id, battery);
console.log(charged.battery, drone.battery);
```

```output
D-7 82
100 82
```

## References

Objects and arrays are passed around **by reference**: assigning them to a new name does not copy them.

```js run
const a = [1, 2];
const b = a;
b.push(3);
const c = [...a];
c.push(4);
console.log(a, b, c);
```

```output
[ 1, 2, 3 ] [ 1, 2, 3 ] [ 1, 2, 3, 4 ]
```

`b` is the same array as `a`; `c` is a real (shallow) copy. "Shallow" means nested arrays and objects inside are still shared — `structuredClone(value)` makes a deep copy.

:::warning
A function that changes an array or object it received changes it for the caller too. Unless that is the documented purpose, copy first: `[...items]`, `{ ...config }`.
:::

## Throwing and catching errors

`throw` stops the current function and hands an error to whoever called it. `try / catch` handles it; `finally` runs either way.

```js run
function parseLevel(text) {
  const level = Number(text);
  if (Number.isNaN(level)) {
    throw new Error(`not a level: ${text}`);
  }
  return level;
}
try {
  console.log(parseLevel('7'));
  console.log(parseLevel('seven'));
  console.log('never printed');
} catch (err) {
  console.log('caught:', err.message);
} finally {
  console.log('scan complete');
}
```

```output
7
caught: not a level: seven
scan complete
```

You can define your own error types by extending `Error` — that lets callers tell *your* errors apart from bugs:

```js
class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}
```

## JSON

JSON is text that describes data. `JSON.parse` turns it into objects — and throws a `SyntaxError` when the text is not valid JSON. `JSON.stringify` goes the other way.

```js run
const text = '{"sector": "N7", "online": true}';
const data = JSON.parse(text);
console.log(data.sector, data.online);
console.log(JSON.stringify({ id: 3, tags: ['a'] }));
```

```output
N7 true
{"id":3,"tags":["a"]}
```

:::check
? After `const a = { n: 1 }; const b = a; b.n = 2;` — what is `a.n`?
- 1
- [x] 2
- `undefined`
- An error, because `a` is const
> `a` and `b` point to the same object. `const` only prevents reassigning `a` itself.
:::

:::check
? What does `{ ...config, port: 80 }` do?
- Changes `config.port` to 80
- [x] Creates a new object with all properties of `config`, but `port` set to 80
- Creates an array
- Throws an error if `config` has no port
> Spread copies the properties into a new object; the later `port: 80` overrides the copied one.
:::

:::check
? What happens when `JSON.parse('not json')` runs?
- It returns `null`
- It returns the string unchanged
- [x] It throws a `SyntaxError`
- It returns `{}`
> Invalid JSON throws. Code that parses untrusted text must be ready to catch that error.
:::
