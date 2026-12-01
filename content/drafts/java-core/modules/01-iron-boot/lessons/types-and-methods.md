---
id: types-and-methods
title: Types & Static Methods
skills: [java.types, java.methods]
minutes: 14
summary: Every variable has a type the compiler checks; static methods take typed parameters and return typed values.
---

In Java every variable has a **type**, fixed when it is declared. The compiler checks every assignment and every call against those types — a `String` can never end up where an `int` is expected.

```java run
public class Types {
    public static void main(String[] args) {
        int crates = 7;
        double weight = 2.5;
        boolean fragile = true;
        char grade = 'A';
        String ship = "Nomad";
        var total = crates * weight;
        System.out.println(ship + ": " + crates + " crates, " + total + " t, grade " + grade + ", fragile " + fragile);
        System.out.println(crates / 2 + " " + (double) crates / 2);
    }
}
```

```output
?fill
```

## Static methods

A method declares the type of each parameter and of its result:

:::breakdown
```java
static String label(int strength) {
```
- `static` — called on the class, without creating an object.
- `String` — the **return type**: this method always gives back a `String`.
- `label` — the method name.
- `(int strength)` — one parameter: its type, then its name.
:::

```java run
public class Signal {
    static String label(int strength) {
        if (strength >= 70) return "strong";
        if (strength >= 30) return "ok";
        return "weak";
    }

    public static void main(String[] args) {
        System.out.println(label(85) + " " + label(30) + " " + label(5));
    }
}
```

```output
?fill
```

:::mistake
**Integer division.** `int / int` is an `int`: `7 / 2` is `3`. Cast one side first — `(double) sum / count` — when you need the fraction. Casting the result (`(double) (sum / count)`) is too late: the fraction is already gone.
:::

:::check
? Which declaration returns a whole number?
- `static void count()`
- [x] `static int count()`
- `static count int()`
- `int static count()`
> The return type comes right before the method name; `void` means "returns nothing".
:::
