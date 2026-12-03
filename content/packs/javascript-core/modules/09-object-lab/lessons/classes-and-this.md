---
id: classes-and-this
title: Classes & this
skills: [js.classes, js.objects]
minutes: 16
summary: class syntax with constructors, methods, getters, static and #private fields, inheritance with extends — and the rule that decides what `this` is.
---

An object literal describes **one** thing. When a program needs many things of the same kind — drones, crew members, beacons — a **class** describes the shape once, and `new` builds as many objects from it as you like. Each object gets its own data; the methods are shared.

```js run
class Drone {
  #battery;
  static built = 0;

  constructor(id, battery = 100) {
    this.id = id;
    this.#battery = battery;
    Drone.built++;
  }

  fly(minutes) {
    const cost = minutes * 2;
    if (cost > this.#battery) return false;
    this.#battery -= cost;
    return true;
  }

  get battery() {
    return this.#battery;
  }

  toString() {
    return `${this.id} (${this.#battery}%)`;
  }
}

const scout = new Drone('D-7', 50);
const spare = new Drone('D-8');
console.log(scout.fly(10), `${scout}`);
console.log(scout.fly(30), scout.battery, spare.battery);
console.log(Drone.built, Object.keys(scout));
```

```output
true D-7 (30%)
false 30 100
2 [ 'id' ]
```

:::breakdown
```js
#battery;
static built = 0;
get battery() {
```
- `#battery` — a **private field**: only code inside the class can read or write it. It does not appear in `Object.keys` or in JSON.
- `static built = 0` — belongs to the class itself (`Drone.built`), not to each object.
- `get battery()` — a **getter**: read like a property (`scout.battery`, no parentheses), computed by a method.
:::

- `constructor` runs once for every `new Drone(...)` and sets up the object; `this` is the new object.
- Methods like `fly` live on the class and are shared by all drones — `this` tells them which drone called.
- `toString()` decides how the object looks inside a template string.

## What is `this`?

`this` is decided **when a function is called**, not where it is written. `scout.fly(10)` calls `fly` *on* `scout`, so `this` is `scout`. Take the method off the object and call it on its own, and `this` is `undefined` — class code always runs in strict mode.

```js run
class Counter {
  count = 0;

  increment() {
    this.count++;
    return this.count;
  }

  incrementArrow = () => {
    this.count++;
    return this.count;
  };
}

const counter = new Counter();
console.log(counter.increment());

const loose = counter.increment;
try {
  loose();
} catch (error) {
  console.log(error.name);
}

const bound = counter.increment.bind(counter);
console.log(bound());

const arrow = counter.incrementArrow;
console.log(arrow());
```

```output
1
TypeError
2
3
```

| How it is called | `this` inside a normal method |
|---|---|
| `counter.increment()` | `counter` |
| `const f = counter.increment; f()` | `undefined` → `TypeError` |
| `counter.increment.bind(counter)()` | `counter` (fixed by `bind`) |
| arrow function `() => …` | the `this` of the place where the arrow was **written** |

:::mistake
**Passing a method as a callback.** `items.forEach(this.add)` hands `forEach` the bare function — `forEach` calls it without an object, so `this` is `undefined` inside `add`. The same happens with `setTimeout(this.tick, 100)` and event handlers. Wrap it in an arrow: `items.forEach((item) => this.add(item))`, or bind it once.
:::

:::mistake
**`function` inside a method.** In `signals.map(function (s) { return this.name + s; })` the inner `function` gets its own `this` (`undefined`). An arrow function has no `this` of its own and uses the method's: `signals.map((s) => this.name + s)`.
:::

## Inheritance

`extends` builds a class on top of another one. The child calls the parent's constructor with `super(...)` and can call the parent's version of a method with `super.method()`.

```js run
class Ship {
  constructor(name) {
    this.name = name;
  }

  describe() {
    return `ship ${this.name}`;
  }
}

class Freighter extends Ship {
  constructor(name, cargo) {
    super(name);
    this.cargo = cargo;
  }

  describe() {
    return `${super.describe()} carrying ${this.cargo.join(' and ')}`;
  }
}

const nomad = new Freighter('Nomad', ['ore', 'ice']);
console.log(nomad.describe());
console.log(nomad instanceof Freighter, nomad instanceof Ship);
```

```output
ship Nomad carrying ore and ice
true true
```

:::try
Press **Experiment** on the `Counter` block and change `incrementArrow` into a normal method. Which line breaks now — and why?
:::

:::check
? `const f = drone.fly; f(5);` — what is `this` inside `fly`, when `Drone` is a class?
- `drone`
- [x] `undefined`
- the global object
- `Drone`
> `this` comes from the call: `f(5)` is called without an object. Class code is strict, so `this` is `undefined` — and `this.#battery` throws a `TypeError`.
:::

:::check
? Why does `Object.keys(scout)` not list `#battery`?
- because it is a getter
- [x] because private fields are not properties of the object
- because it is a number
- because `Object.keys` only lists strings
> `#battery` is a private field. It exists on the object, but only code inside the class can see it — `Object.keys`, `for…in` and `JSON.stringify` cannot.
:::
