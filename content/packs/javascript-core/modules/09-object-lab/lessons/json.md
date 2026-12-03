---
id: json
title: JSON
skills: [js.json, js.objects]
minutes: 14
summary: JSON.stringify and JSON.parse — what survives the trip, what silently changes (undefined, NaN, Date, Map, Set), pretty printing, revivers and broken input.
---

**JSON** is the text format of the web: configuration files, save games, API responses. `JSON.stringify` turns a value into JSON text, `JSON.parse` turns the text back into a value. JSON only knows six kinds of values — objects, arrays, strings, numbers, `true`/`false` and `null`. Everything else is **converted or dropped**, without an error.

```js run
const report = {
  ship: 'Nomad',
  crew: ['NOVA', 'ORION'],
  fuel: NaN,
  captain: undefined,
  launched: new Date(Date.UTC(2077, 0, 15)),
  cargo: new Map([['ore', 4]]),
  log() {},
};
console.log(JSON.stringify(report));
console.log(JSON.stringify([undefined, () => 1, Infinity]));
console.log(JSON.stringify({ id: 'B7', tags: ['x', 'y'] }, null, 2));
```

```output
{"ship":"Nomad","crew":["NOVA","ORION"],"fuel":null,"launched":"2077-01-15T00:00:00.000Z","cargo":{}}
[null,null,null]
{
  "id": "B7",
  "tags": [
    "x",
    "y"
  ]
}
```

| Value | In an object | In an array |
|---|---|---|
| `undefined`, functions | the property disappears | becomes `null` |
| `NaN`, `Infinity` | `null` | `null` |
| `Date` | ISO text: `"2077-01-15T00:00:00.000Z"` | ISO text |
| `Map`, `Set` | `{}` — the content is lost | `{}` |
| an object with `toJSON()` | whatever `toJSON()` returns | the same |

:::breakdown
```js
JSON.stringify(value, null, 2)
```
- `value` — what to turn into text.
- `null` — the *replacer*: a function or a list of property names to keep; `null` keeps everything.
- `2` — indent nested levels by two spaces: readable output for files and logs.
:::

## Parsing

`JSON.parse` builds plain objects, arrays, strings, numbers, booleans and `null` — nothing more. A date comes back as a **string**. A *reviver* function can rebuild richer values while parsing. And text that is not valid JSON throws a `SyntaxError`.

```js run
const text = '{"ship":"Nomad","launched":"2077-01-15T00:00:00.000Z","crew":2}';
const data = JSON.parse(text);
console.log(typeof data.launched, data.crew + 1);

const revived = JSON.parse(text, (key, value) => (key === 'launched' ? new Date(value) : value));
console.log(revived.launched.getUTCFullYear());

for (const broken of ["{'ship': 'Nomad'}", '{"crew": 2,}', '']) {
  try {
    JSON.parse(broken);
  } catch (error) {
    console.log(error.name);
  }
}
```

```output
string 3
2077
SyntaxError
SyntaxError
SyntaxError
```

JSON is stricter than JavaScript: keys and strings need **double** quotes, trailing commas are not allowed, and comments do not exist.

:::mistake
**`JSON.parse(JSON.stringify(x))` as a deep copy.** It works for plain data — and silently breaks everything else: dates become strings, `Map`s and `Set`s become `{}`, `undefined` properties vanish. Use `structuredClone(x)` to copy, and keep JSON for saving and sending.
:::

:::mistake
**Parsing without `try`.** Text from a file, a network or a user can be broken. `JSON.parse` on it throws a `SyntaxError` that ends your program unless you catch it — decide what broken input should mean (a default, `null`, an error message) and handle it where you parse.
:::

:::try
Press **Experiment** on the first block and add `toJSON() { return { ship: this.ship }; }` to `report`. What does `JSON.stringify(report)` print now?
:::

:::check
? What is `JSON.stringify({ a: undefined, b: null })`?
- `{"a":undefined,"b":null}`
- `{"a":null,"b":null}`
- [x] `{"b":null}`
- it throws a `TypeError`
> `undefined` does not exist in JSON. In an object the property is dropped; `null` is a real JSON value and stays.
:::

:::check
? `const s = JSON.parse('{"when":"2077-01-15T00:00:00.000Z"}');` — what is `typeof s.when`?
- `"object"` — a `Date`
- [x] `"string"`
- `"number"`
- `"undefined"`
> JSON has no date type. Dates travel as text, and `JSON.parse` gives you that text back unless a reviver turns it into a `Date`.
:::
