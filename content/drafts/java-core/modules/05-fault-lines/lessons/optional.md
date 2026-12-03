---
id: optional
title: Optional
skills: [java.optional]
minutes: 12
summary: Optional makes "there may be no result" part of a method's type — isPresent, orElse, map, and why get() without a check is a trap.
---

A search can fail: no crew member with that callsign, no crate of that kind. Returning `null` for "nothing found" works until somebody forgets to check — then a `NullPointerException` appears far away from the real cause. `Optional<T>` puts the possibility of "nothing" into the **return type**, so every caller sees it.

```java run
import java.util.List;
import java.util.Optional;

public class Lookup {
    static Optional<String> findCallsign(List<String> roster, String prefix) {
        for (String name : roster) {
            if (name.startsWith(prefix)) return Optional.of(name);
        }
        return Optional.empty();
    }

    public static void main(String[] args) {
        List<String> roster = List.of("NOVA", "ORION", "VEGA");
        Optional<String> hit = findCallsign(roster, "OR");
        Optional<String> miss = findCallsign(roster, "X");
        System.out.println(hit.isPresent() + " " + hit.get());
        System.out.println(miss.isPresent() + " " + miss.orElse("nobody"));
        System.out.println(hit.map(String::length).orElse(0));
        System.out.println(miss);
    }
}
```

```output
?fill
```

:::breakdown
```java
hit.map(String::length).orElse(0)
```
- `hit.map` — transform the value **if** there is one; an empty `Optional` stays empty.
- `String::length` — the transformation: a method reference, the same as `name -> name.length()`.
- `.orElse(0)` — unpack: the value, or `0` when there is none.
:::

| Method | Returns | When empty |
|---|---|---|
| `isPresent()` / `isEmpty()` | `boolean` | `false` / `true` |
| `orElse(fallback)` | the value | the fallback |
| `map(f)` | `Optional` of `f(value)` | an empty `Optional` |
| `ifPresent(action)` | nothing | does nothing |
| `get()` / `orElseThrow()` | the value | throws `NoSuchElementException` |

:::mistake
**`get()` without a check.** `findCallsign(roster, "X").get()` throws `NoSuchElementException` — the same crash as an unchecked `null`, only with a different name. Prefer `orElse`, `map` or `ifPresent`; call `get()` only right after `isPresent()` returned `true`.
:::

:::mistake
**Returning `null` from a method declared to return `Optional`.** The caller trusts the type and calls `.isPresent()` — on `null`. Return `Optional.empty()` instead.
:::

:::try
Press **Experiment** and print `miss.map(String::length).orElse(-1)`. Then try `miss.get()` and read the exception.
:::

:::check
? `Optional<String> o = Optional.empty();` — what is `o.map(String::toUpperCase).orElse("none")`?
- `null`
- [x] `"none"`
- `"NONE"`
- it throws `NoSuchElementException`
> `map` on an empty `Optional` does nothing and stays empty, so `orElse` returns the fallback unchanged.
:::
