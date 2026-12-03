---
id: decisions-and-switch
title: Decisions & switch
skills: [java.control]
minutes: 14
summary: if/else chains, logical operators, the ternary operator, switch expressions — and why strings are compared with equals, never with ==.
---

A program that always does the same thing is a script. Decisions make it react: `if` runs a block only when a **boolean** condition is true. Java is strict here — the condition must really be a `boolean`; `if (count)` with an `int` does not compile.

```java run
public class Clearance {
    public static void main(String[] args) {
        int level = 3;
        boolean onDuty = true;
        if (level >= 4) {
            System.out.println("full access");
        } else if (level >= 2 && onDuty) {
            System.out.println("deck access");
        } else {
            System.out.println("no access");
        }
        String zone = level > 2 ? "inner" : "outer";
        System.out.println(zone);
    }
}
```

```output
?fill
```

Conditions combine with `&&` (and), `||` (or) and `!` (not). Both `&&` and `||` **short-circuit**: if the left side already decides the result, the right side is not evaluated — `name != null && name.isEmpty()` never calls `isEmpty()` on `null`.

The **ternary operator** `condition ? a : b` is an `if/else` that produces a value. Use it for short choices between two values, not for whole programs.

## switch expressions

When one value is compared with many constants, a **switch expression** (Java 14+) is clearer than an `if` chain. It produces a value, and the arrow form never falls through to the next case.

```java run
public class Router {
    static int priority(String level) {
        return switch (level) {
            case "critical" -> 3;
            case "warning", "notice" -> 2;
            case "info" -> 1;
            default -> 0;
        };
    }

    public static void main(String[] args) {
        System.out.println(priority("critical") + " " + priority("notice") + " " + priority("debug"));
    }
}
```

```output
?fill
```

:::breakdown
```java
case "warning", "notice" -> 2;
```
- `case "warning", "notice"` — several labels can share one branch.
- `->` — the arrow form: exactly this branch runs, no `break` needed, no fall-through.
- `2;` — the value the whole switch expression produces for this branch.
:::

A switch expression must cover **every** possible value. For strings and numbers that means a `default` branch; without it the code does not compile.

## Comparing strings

`==` compares whether two variables point to the **same object**. Two different `String` objects can hold the same text. To compare text, use `equals`.

```java run
public class Equality {
    public static void main(String[] args) {
        String typed = new String("admin");
        System.out.println(typed == "admin");
        System.out.println(typed.equals("admin"));
        System.out.println("ADMIN".equalsIgnoreCase("admin"));
    }
}
```

```output
?fill
```

:::mistake
**`==` on strings.** `role == "admin"` sometimes *seems* to work: identical literals in one program are often the same object. Text read from input, a file, a network or built with `+` or `split` is a new object — and then `==` is `false` although the text is identical. Always write `role.equals("admin")` (or `"admin".equals(role)`, which is also safe when `role` is `null`).
:::

:::try
Press **Experiment** on the `Router` block and remove the `default` branch. Read the compiler message — Java refuses a switch expression that could run out of cases.
:::

:::check
? `String a = "on"; String b = new String("on");` — which expression is `true`?
- `a == b`
- [x] `a.equals(b)`
- both
- neither
> `new String` always creates a new object, so `a == b` is `false`. `equals` compares the characters.
:::

:::check
? What does `switch (n) { case 1 -> "one"; case 2 -> "two"; }` need to compile as a switch *expression* with an `int` `n`?
- a `break` after each case
- [x] a `default` branch
- curly braces around each value
- nothing, it compiles
> A switch expression must produce a value for every input. For an `int`, only `default` covers all the remaining values.
:::
