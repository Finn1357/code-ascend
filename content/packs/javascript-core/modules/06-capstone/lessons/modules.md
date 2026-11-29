---
id: modules
title: "Modules: import & export"
skills: [js.modules, js.functions]
minutes: 15
summary: Split a program into files with ES modules — named and default exports, relative paths, live bindings and the mistakes that break imports.
---

One file is fine for fifty lines. At five hundred, everything depends on everything: a change to the price calculation can break the report, and nobody can find the function they need. **Modules** split a program into files with clear borders. Each file decides what it shares (`export`) and what it needs (`import`) — everything else stays private.

## Exporting

`export` in front of a declaration makes it available to other files. Everything without `export` is private to the file.

```js run
const ROUND = 100; // private: no export
export const TAX = 0.2;
export function withTax(price) {
  return Math.round(price * (1 + TAX) * ROUND) / ROUND;
}
console.log(withTax(10));
console.log(withTax(19.99));
```

```output
12
23.99
```

This one file runs on its own — the exports simply wait for someone to import them. The other side needs a second file. Lesson examples run as a single file, so the two-file examples below are shown, not run; the missions of this module run them for real.

```js
// pricing.js
export const TAX = 0.2;
export function withTax(price) {
  return Math.round(price * (1 + TAX) * 100) / 100;
}
export default function formatPrice(price) {
  return `${price.toFixed(2)} cr`;
}

// shop.js
import formatPrice, { TAX, withTax as gross } from './pricing.js';
console.log(formatPrice(gross(10)), `tax ${TAX * 100}%`);   // 12.00 cr tax 20%
```

:::breakdown
```js
import formatPrice, { TAX, withTax as gross } from './pricing.js';
```
- `import` — loads another module before this file runs.
- `formatPrice,` — the **default import**: the module's one main value. You choose the local name freely.
- `{ TAX,` — a **named import**: the name must match an `export` of the other file exactly.
- `withTax as gross` — `as` renames on import, for example to avoid a clash with a local name.
- `from` — introduces where the module lives.
- `'./pricing.js'` — a **relative path**: `./` is the folder of this file, `../` one folder up. Node needs the full file name, extension included.
:::

## Named or default?

| | Named export | Default export |
|---|---|---|
| Declare | `export function withTax() {}` | `export default function formatPrice() {}` |
| How many | as many as you like | at most one per module |
| Import | `import { withTax } from './pricing.js'` | `import formatPrice from './pricing.js'` |
| Name on import | the exported name (or `as`) | any name |

Named exports are the safer default: the names are checked (a typo is an error, not `undefined`), editors can auto-import them, and a module can share several things. Use a default export when a module has exactly one obvious main thing.

## Imports are live

An import is not a copy — it is a **live view** of the exporter's binding. When the exporting module changes the value, every importer sees the change:

```js
// counter.js
export let count = 0;
export function inc() {
  count += 1;
}

// app.js
import { count, inc } from './counter.js';
inc();
inc();
console.log(count);   // 2 — not 0
```

You cannot assign to an import (`count = 5` in `app.js` throws a `TypeError`): only the module that owns a binding may change it. That keeps the borders between modules honest.

## One job per module

Good module borders follow responsibilities, not file size. The capstone *Signal Archive* is a typical shape:

- `parser.js` — text in, validated records out
- `stats.js` and `alerts.js` — pure functions over records
- `archive.js` — wires the others together and formats the report

Each file can be tested on its own, and a change to the report format cannot break the parser.

## CommonJS vs ES modules

Older Node code uses **CommonJS**: `require()` and `module.exports`. You will still meet it everywhere.

| | CommonJS | ES modules |
|---|---|---|
| Import | `const { withTax } = require('./pricing')` | `import { withTax } from './pricing.js'` |
| Export | `module.exports = { withTax }` | `export function withTax() {}` |
| Values | a copy of the exports object at require time | live bindings |
| In Node | default for `.js` files | `.mjs` files, or `"type": "module"` in `package.json` |

Modern code — and every exported CODE//ASCEND project — uses ES modules.

## What runs where

Mission files support static `import` / `export` between the files of the mission folder, with live bindings and circular imports. Node's built-in modules work too:

```js run
import { EOL } from 'node:os';
console.log(typeof EOL);
```

```output
string
```

Three module features are **not** available in missions, and you get a clear error instead of wrong behaviour: `import.meta`, dynamic `import()` and top-level `await` (put the code into an `async function` and call it).

## Common mistakes

:::mistake
**Named import of a default export.** `import { formatPrice } from './pricing.js'` asks for an export *named* `formatPrice` — but the file only has a *default* export. The program stops at that line with `SyntaxError: The requested module './pricing.js' does not provide an export named 'formatPrice'`. Read the other file's `export` lines: `export default` → import without braces.
:::

:::mistake
**Forgetting `export`.** A function without `export` is private. Importing it gives the same "does not provide an export named …" error — the message names exactly what is missing, so check the spelling and the `export` keyword in the other file.
:::

:::mistake
**Leaving out the extension.** `from './pricing'` happens to work inside CODE//ASCEND, but Node's module loader needs `'./pricing.js'` and stops with `ERR_MODULE_NOT_FOUND`. Exporting a project warns you about every import without an extension.
:::

:::check
? `export default function formatPrice() {}` — which import is correct?
- `import { formatPrice } from './pricing.js'`
- [x] `import formatPrice from './pricing.js'`
- `import * from './pricing.js'`
- `import default from './pricing.js'`
> A default export is imported without braces, under any name you like. Braces ask for a *named* export.
:::

:::check
? `counter.js` exports `let count = 0` and a function `inc()` that increments it. After `inc()` in another file, what does that file see in its imported `count`?
- 0 — imports are copies
- [x] 1 — imports are live views of the binding
- `undefined`
- a TypeError
> ES module imports are live bindings: the importer always reads the exporter's current value.
:::

:::check
? Which file is reachable as `'../shared/format.js'` from `src/app/main.js`?
- `src/app/shared/format.js`
- [x] `src/shared/format.js`
- `shared/format.js`
- `src/format.js`
> `..` goes one folder up from `src/app/` to `src/`, then into `shared/`.
:::
