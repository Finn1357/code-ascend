---
id: classes-and-objects
title: Classes & Objects
skills: [java.classes]
minutes: 16
summary: A class is a blueprint, an object is one thing built from it — fields, constructors, this, instance methods, static members and references.
---

So far every method was `static`: it belonged to the class and worked only with its parameters. Real programs model **things** — a drone, a fuel cell, a crew member — that carry their own data. A **class** describes such a thing; every **object** created with `new` has its own copy of the class's **fields**.

```java run
public class Drones {
    static class Drone {
        private final String id;
        private int battery;

        Drone(String id, int battery) {
            this.id = id;
            this.battery = battery;
        }

        boolean fly(int minutes) {
            int cost = minutes * 2;
            if (cost > battery) return false;
            battery -= cost;
            return true;
        }

        int battery() {
            return battery;
        }

        @Override
        public String toString() {
            return id + " (" + battery + "%)";
        }
    }

    public static void main(String[] args) {
        Drone scout = new Drone("D-7", 50);
        System.out.println(scout.fly(10) + " " + scout);
        System.out.println(scout.fly(20) + " " + scout);
        Drone same = scout;
        same.fly(5);
        System.out.println(scout.battery());
    }
}
```

```output
?fill
```

`Drone` is written inside `Drones` here so the example fits in one file; a `static` nested class works like a normal class. In larger programs each class usually gets its own file.

:::breakdown
```java
Drone(String id, int battery) {
    this.id = id;
```
- `Drone(String id, int battery)` — the **constructor**: same name as the class, no return type. `new Drone("D-7", 50)` calls it.
- `this.id` — the field `id` of the object being built. `this` is needed because the parameter has the same name.
- `= id;` — the parameter's value.
:::

- `private` fields can only be touched by the class's own code. Other code goes through methods like `fly` and `battery()`, which keep the object consistent (the battery never goes negative).
- `final` fields are set once, in the constructor, and never change.
- `toString()` decides how the object looks when it is printed or joined with a string. `@Override` asks the compiler to check that you really replace an inherited method.

## References

A variable of a class type does not hold the object — it holds a **reference** to it. `Drone same = scout;` copies the reference, so both names reach the same drone. That is why `same.fly(5)` changed `scout.battery()` above.

## static versus instance

A `static` field exists once for the whole class; an instance field exists once per object.

```java run
public class Counter {
    static int created = 0;
    final int number;

    Counter() {
        created++;
        number = created;
    }

    public static void main(String[] args) {
        Counter a = new Counter();
        Counter b = new Counter();
        System.out.println(a.number + " " + b.number + " " + Counter.created);
    }
}
```

```output
?fill
```

:::mistake
**Forgetting `this.` in the constructor.** `id = id;` assigns the parameter to itself — the field stays `null` (or `0`), and the compiler does not complain. When a parameter has the same name as a field, write `this.id = id;`.
:::

:::try
Press **Experiment** on the `Drones` block and make `battery` a `static` field. Create a second drone and watch both share one battery.
:::

:::check
? `Drone a = new Drone("A", 50); Drone b = a; b.fly(10);` — what is `a.battery()`?
- 50
- [x] 30
- 40
- it does not compile
> `b = a` copies the reference: there is only one drone, and flying 10 minutes costs 20.
:::

:::check
? Which line declares a constructor of `class Cell`?
- `void Cell() { }`
- [x] `Cell(int capacity) { }`
- `static Cell create() { }`
- `Cell void(int capacity) { }`
> A constructor has the class's name and no return type — not even `void`. `void Cell()` is an ordinary method that happens to share the name.
:::
