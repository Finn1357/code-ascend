---
id: maps-and-sets
title: Maps & Sets
skills: [java.maps]
minutes: 15
summary: Key–value lookups with HashMap and TreeMap, counting with merge, grouping with computeIfAbsent, and sets that keep each value once.
---

A **map** stores values under keys: a crew member's deck, the stock of each cargo type, the count of each scan result. Looking up a key is fast no matter how large the map is. A **set** stores each value at most once.

```java run
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;

public class Maps {
    public static void main(String[] args) {
        Map<String, Integer> cargo = new TreeMap<>();
        cargo.put("fuel", 4);
        cargo.put("ore", 9);
        cargo.put("fuel", 6);
        System.out.println(cargo);
        System.out.println(cargo.get("ore") + " " + cargo.get("water") + " " + cargo.getOrDefault("water", 0));

        String[] scans = {"ore", "ice", "ore", "fuel", "ore"};
        Map<String, Integer> counts = new TreeMap<>();
        for (String scan : scans) {
            counts.merge(scan, 1, Integer::sum);
        }
        System.out.println(counts);

        Set<String> seen = new TreeSet<>(Set.of("VEGA", "NOVA"));
        System.out.println(seen.add("NOVA") + " " + seen.add("ORION") + " " + seen);
    }
}
```

```output
?fill
```

`put` with an existing key replaces the old value. `get` returns `null` for a missing key — `getOrDefault` lets you choose the fallback. `Set.add` returns whether the value was new.

:::breakdown
```java
counts.merge(scan, 1, Integer::sum);
```
- `counts.merge` — store a value under a key, combining it with the value already there.
- `scan` — the key.
- `1` — the value to store when the key is new.
- `Integer::sum` — how to combine old and new value when the key exists: here old + 1.
:::

## Which map, which order?

| Class | Order when you loop over it | Use it for |
|---|---|---|
| `HashMap` | no promised order | fast lookups when order does not matter |
| `LinkedHashMap` | the order of insertion | keeping the input order |
| `TreeMap` | sorted by key | sorted output, reports |

The same three exist for sets: `HashSet`, `LinkedHashSet`, `TreeSet`. Never rely on the order of a `HashMap` — it can change with the data and between Java versions.

## Looping over a map and grouping

`entrySet()` gives you key and value together. `computeIfAbsent` creates a value the first time a key is seen — perfect for grouping.

```java run
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class Entries {
    public static void main(String[] args) {
        String[] assignments = {"NOVA:2", "VEGA:1", "ORION:2"};
        Map<String, List<String>> decks = new LinkedHashMap<>();
        for (String a : assignments) {
            String[] parts = a.split(":");
            decks.computeIfAbsent(parts[1], deck -> new ArrayList<>()).add(parts[0]);
        }
        for (Map.Entry<String, List<String>> e : decks.entrySet()) {
            System.out.println("deck " + e.getKey() + " -> " + e.getValue());
        }
    }
}
```

```output
?fill
```

:::mistake
**Unboxing `null`.** `int count = stock.get("water");` compiles — and throws `NullPointerException` when the key is missing: `get` returns `null`, and `null` cannot become an `int`. Use `getOrDefault(key, 0)` or check `containsKey` first.
:::

:::try
Press **Experiment** on the `Maps` block and replace `TreeMap` with `HashMap` in the `counts` line. The counts stay the same — does the order?
:::

:::check
? `Map<String, Integer> m = new HashMap<>(); m.put("a", 1); m.put("a", 2);` — what is `m.size()` and `m.get("a")`?
- 2 and 1
- [x] 1 and 2
- 2 and 2
- an exception for the duplicate key
> A key exists at most once. `put` with an existing key replaces its value.
:::
