---
id: records-and-equality
title: Records & Equality
skills: [java.records]
minutes: 15
summary: Records model plain data in one line; equals compares content, == compares identity, and hashCode must agree with equals.
---

Many classes only carry data: a crate with an id and a weight, a point with x and y. Writing fields, constructor, accessors, `equals`, `hashCode` and `toString` by hand for each of them is long and easy to get wrong. A **record** (Java 16+) declares all of that in one line.

```java run
import java.util.HashSet;
import java.util.Set;

public class Records {
    record Crate(String id, int weight) {
        Crate {
            if (weight < 0) throw new IllegalArgumentException("negative weight");
        }

        boolean heavy() {
            return weight > 100;
        }
    }

    public static void main(String[] args) {
        Crate a = new Crate("C1", 120);
        Crate b = new Crate("C1", 120);
        System.out.println(a);
        System.out.println(a.weight() + " " + a.heavy());
        System.out.println((a == b) + " " + a.equals(b));
        Set<Crate> unique = new HashSet<>(Set.of(a));
        unique.add(b);
        System.out.println(unique.size());
        try {
            new Crate("C2", -5);
        } catch (IllegalArgumentException e) {
            System.out.println("rejected: " + e.getMessage());
        }
    }
}
```

```output
?fill
```

:::breakdown
```java
record Crate(String id, int weight) {
```
- `record` — a class for plain data: Java generates the constructor, the accessors, `equals`, `hashCode` and `toString`.
- `Crate` — the record's name.
- `(String id, int weight)` — the components. Each becomes a `private final` field and an accessor method: `id()`, `weight()`.
:::

The block `Crate { ... }` without parentheses is a **compact constructor**: it runs before the fields are set and is the place to reject invalid data. Records are **immutable** — there are no setters; a "changed" crate is a new record.

| | Class | Record |
|---|---|---|
| Fields | you declare them | from the components, always `final` |
| `equals` / `hashCode` | identity, unless you override both | compares all components |
| `toString` | `Crate@1b6d3586` | `Crate[id=C1, weight=120]` |
| Changing data | setters possible | create a new record |

## == versus equals

`==` asks: *is this the same object?* `equals` asks: *do these two objects mean the same thing?* For records, `equals` compares all components. For your own classes, `equals` is identity — exactly like `==` — until you override it.

## The hashCode contract

`HashSet` and `HashMap` first look at `hashCode()` to find the right bucket and only then call `equals`. If two equal objects return different hash codes, the set looks in the wrong bucket and stores a duplicate.

```java run
import java.util.HashSet;
import java.util.Set;

public class Ghosts {
    static class Badge {
        final String id;

        Badge(String id) {
            this.id = id;
        }

        @Override
        public boolean equals(Object other) {
            return other instanceof Badge b && b.id.equals(id);
        }
    }

    public static void main(String[] args) {
        Set<Badge> badges = new HashSet<>();
        badges.add(new Badge("B7"));
        badges.add(new Badge("B7"));
        System.out.println(new Badge("B7").equals(new Badge("B7")) + " " + badges.size());
    }
}
```

```output
?fill
```

:::mistake
**Overriding `equals` without `hashCode`.** The two badges above are equal, yet the set holds both: without `hashCode`, each object gets its own identity-based hash. Rule: override both or neither — `Objects.hash(id, level)` builds a fitting `hashCode` from the same fields `equals` compares. Or make it a record, which does both for you.
:::

:::try
Press **Experiment** on the `Ghosts` block and turn `Badge` into `record Badge(String id) {}` (delete the old body). The set size changes — why?
:::

:::check
? `record Point(int x, int y) {}` — what does `new Point(1, 2).equals(new Point(1, 2))` return, and what does `==` return for the same two expressions?
- `false` and `false`
- [x] `true` and `false`
- `true` and `true`
- it does not compile
> Records compare their components in `equals`. `==` compares identity, and `new` always creates a new object.
:::
