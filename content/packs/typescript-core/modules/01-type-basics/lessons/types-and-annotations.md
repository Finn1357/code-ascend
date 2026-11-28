---
id: types-and-annotations
title: Types & Annotations
skills: [ts.annotations]
minutes: 10
summary: Add types to values and functions, let TypeScript infer the rest, and read your first type errors.
---

TypeScript is JavaScript plus a **type checker**. You describe what kind of value a name holds, and the checker reports mistakes *before* the code ever runs.

```ts run
const callsign: string = 'Ada';
let level: number = 3;
const online: boolean = true;
level = level + 1;
console.log(callsign, level, online);
```

```output
Ada 4 true
```

The part after the colon is a **type annotation**. When the program runs, all types are erased — what executes is plain JavaScript.

## Inference

You rarely need to write every type. TypeScript **infers** types from values:

```ts run
const sector = 'N7';
let charge = 40;
const readings = [3, 8, 2];
console.log(typeof sector, typeof charge, readings.length);
```

```output
string number 3
```

`charge` is inferred as `number`, `readings` as `number[]`. Hover over a name in the editor to see its type.

## Your first type error

Because `charge` is a `number`, this is rejected — the program never gets the chance to do something strange:

```ts
let charge = 40;
charge = 'full';
// error TS2322: Type 'string' is not assignable to type 'number'.
```

:::tip
In CODE//ASCEND, TypeScript missions are checked in **strict mode** — the same mode most professional projects use. Type errors appear in the editor as red squiggles, and a mission only counts as solved when the type check passes too.
:::

## Functions

Annotate parameters and the return type. Default values work as in JavaScript:

```ts run
function shield(base: number, bonus: number = 0): number {
  return base + bonus;
}
const label = (name: string): string => name.toUpperCase();
console.log(shield(10, 5), label('relay'));
```

```output
15 RELAY
```

## Arrays and tuples

`string[]` is an array of strings. A **tuple** like `[string, number]` is an array with a fixed length and a type per position:

```ts run
const crew: string[] = ['Ada', 'Lin'];
crew.push('Nyx');
const pair: [string, number] = ['N7', 42];
console.log(crew.length, pair[0], pair[1]);
```

```output
3 N7 42
```

:::check
? What happens with `let n: number = 5; n = 'five';`?
- It prints "five"
- [x] The type checker reports an error
- `n` silently becomes `NaN`
- Nothing — TypeScript allows it
> `n` was declared as `number`, so assigning a string is a type error (TS2322).
:::

:::check
? What does TypeScript do with the types when your program runs?
- It checks them again at runtime
- [x] They are erased; plain JavaScript runs
- It converts values to the annotated types
- It slows the program down to check every value
> Types exist only for the checker. At runtime they are gone, which is why TypeScript adds no runtime cost.
:::

:::check
? Which type fits the value `['N7', 42]` exactly, as a fixed pair?
- `string[]`
- [x] `[string, number]`
- `number[]`
- `string`
> A tuple type describes each position: a string first, then a number.
:::
