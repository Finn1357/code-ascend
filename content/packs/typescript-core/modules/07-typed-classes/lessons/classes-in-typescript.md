---
id: classes-in-typescript
title: Classes in TypeScript
skills: [ts.classes, ts.objects]
minutes: 16
summary: Typed fields, implements, readonly, private versus #private — which rules the checker enforces, and what still exists when the types are erased.
---

A TypeScript class is a JavaScript class with types on its fields, parameters and methods. The checker uses them to stop mistakes before the code runs — and then **erases** them. Knowing which rules survive at run time and which exist only for the checker is the key to using classes well.

```ts run
interface Rechargeable {
  readonly id: string;
  charge(amount: number): number;
}

class Battery implements Rechargeable {
  readonly id: string;
  private level: number;
  #cycles = 0;

  constructor(id: string, level = 0) {
    this.id = id;
    this.level = level;
  }

  charge(amount: number): number {
    this.level = Math.min(100, this.level + amount);
    this.#cycles++;
    return this.level;
  }

  get cycles(): number {
    return this.#cycles;
  }
}

const cell = new Battery('B-1', 40);
console.log(cell.charge(30), cell.charge(50), cell.cycles);
console.log(Object.keys(cell));
console.log(JSON.stringify(cell));
```

```output
70 100 2
[ 'id', 'level' ]
{"id":"B-1","level":100}
```

:::breakdown
```ts
class Battery implements Rechargeable {
```
- `class Battery` — one declaration that is both a **type** (`Battery`) and a constructor that exists at run time.
- `implements Rechargeable` — a promise the checker verifies: the class has every member the interface requires. It is erased at run time and adds nothing to the class.
:::

The checker now refuses code that breaks the class's rules:

```ts
cell.id = 'B-2';    // error TS2540: Cannot assign to 'id' because it is a read-only property.
cell.level = 999;   // error TS2341: Property 'level' is private and only accessible within class 'Battery'.
```

## private versus #private

Look at the output again: `level` is `private`, yet it shows up in `Object.keys` and in the JSON. `private` is a **checker rule** — after erasure, `level` is an ordinary property. `#cycles` is a **JavaScript private field**: it really does not exist outside the class, at run time too.

| | `private level` | `#cycles` | `readonly id` |
|---|---|---|---|
| Who enforces it | the checker | the JavaScript engine | the checker |
| Visible in `Object.keys` / JSON | yes | no | yes |
| Can be changed at run time from outside | yes, if the checker is bypassed | no | yes, if the checker is bypassed |
| Use it for | API hygiene inside a typed code base | data that must stay hidden | values set once in the constructor |

:::mistake
**Parameter properties.** Many TypeScript code bases write `constructor(private level: number) {}` as a shortcut that declares and assigns a field at once. That shortcut generates JavaScript code, so it is not *erasable* — Node's built-in TypeScript support and CODE//ASCEND missions (which follow its rules) reject it. Declare the field and assign it in the constructor, as above.
:::

:::mistake
**Treating `private` as security.** `private` keeps honest code from touching a field — it does not hide anything. `JSON.stringify`, `Object.keys`, `obj['level']` and plain JavaScript callers all see it. Use `#private` for data that must not leak.
:::

:::try
Press **Experiment** and add `console.log(cell['level']);`. The checker allows the bracket access to a `private` field — an intentional escape hatch. Then try `cell['#cycles']`.
:::

:::check
? A class has `private token: string`. What does `JSON.stringify(instance)` do with it?
- leaves it out, because it is private
- [x] includes it, because after erasure it is a normal property
- throws an error
- writes `"[private]"`
> `private` exists only for the checker. At run time `token` is an ordinary property — use a `#token` field to keep it out of JSON.
:::

:::check
? What does `implements Rechargeable` change at run time?
- it copies the interface's methods into the class
- it checks the arguments of every call
- [x] nothing — the checker verifies the class, then the clause is erased
- it makes `id` read-only
> Interfaces and `implements` are types only. They let the checker prove the class fits the interface and disappear from the JavaScript.
:::
