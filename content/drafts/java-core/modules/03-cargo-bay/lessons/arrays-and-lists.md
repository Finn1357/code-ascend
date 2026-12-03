---
id: arrays-and-lists
title: Arrays & Lists
skills: [java.collections]
minutes: 15
summary: Fixed-size arrays, resizable ArrayLists, generics, boxing — and the List.of list that refuses every change.
---

Java has two everyday ways to keep several values in order. An **array** has a fixed length, chosen when it is created. A **list** (`ArrayList`) grows and shrinks as you add and remove elements.

```java run
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class Lists {
    public static void main(String[] args) {
        int[] fixed = new int[3];
        fixed[0] = 7;
        System.out.println(Arrays.toString(fixed) + " length " + fixed.length);

        List<String> crew = new ArrayList<>();
        crew.add("NOVA");
        crew.add("ORION");
        crew.add(0, "VEGA");
        System.out.println(crew + " size " + crew.size());
        System.out.println(crew.get(1) + " " + crew.contains("ORION") + " " + crew.indexOf("RIGEL"));
        crew.remove("NOVA");
        System.out.println(crew);
    }
}
```

```output
?fill
```

A new `int[]` is filled with `0` (`false` for `boolean[]`, `null` for object arrays). Printing an array directly shows a cryptic address — `Arrays.toString` shows the content. Lists print their content on their own.

| | Array `int[]` | List `List<Integer>` |
|---|---|---|
| Size | fixed: `a.length` | grows: `list.size()` |
| Read / write | `a[i]`, `a[i] = x` | `list.get(i)`, `list.set(i, x)` |
| Add | impossible | `list.add(x)`, `list.add(i, x)` |
| Element types | primitives and objects | objects only (`Integer`, not `int`) |

## Generics and boxing

The type in angle brackets says what the list holds: `List<String>`, `List<Integer>`. Generics only work with classes, so a list of numbers uses `Integer`, the **boxed** version of `int`. Java converts automatically between `int` and `Integer` — usually.

```java run
import java.util.ArrayList;
import java.util.List;

public class Boxes {
    public static void main(String[] args) {
        List<Integer> loads = new ArrayList<>(List.of(10, 20, 30));
        loads.remove(1);
        System.out.println(loads);
        loads.remove(Integer.valueOf(10));
        System.out.println(loads);

        List<Integer> fixedList = List.of(1, 2, 3);
        try {
            fixedList.add(4);
        } catch (UnsupportedOperationException e) {
            System.out.println("List.of is read-only");
        }
    }
}
```

```output
?fill
```

:::breakdown
```java
List<Integer> loads = new ArrayList<>(List.of(10, 20, 30));
```
- `List<Integer>` — the declared type: a list of `Integer` objects. Declaring the interface `List` keeps the code independent of the concrete class.
- `new ArrayList<>` — a resizable list; the empty `<>` lets the compiler fill in `Integer`.
- `List.of(10, 20, 30)` — a fixed, read-only list, used here only as the starting content of the new `ArrayList`.
:::

:::mistake
**`remove(1)` on a `List<Integer>`.** `List` has two `remove` methods: `remove(int index)` and `remove(Object value)`. With a plain `1`, Java picks the index version — it removes the *second* element, not the value 1. Write `remove(Integer.valueOf(1))` to remove a value.
:::

:::mistake
**Changing a `List.of` list.** `List.of(...)` and `Arrays.asList(...)` are not plain `ArrayList`s: `add` on a `List.of` list throws `UnsupportedOperationException` at run time — the compiler does not warn you. Copy it first: `new ArrayList<>(List.of(...))`.
:::

:::try
Press **Experiment** on the `Boxes` block and change `loads.remove(1)` to `loads.remove(Integer.valueOf(1))`. What happens when the value is not in the list?
:::

:::check
? `int[] slots = new int[4];` — what is `slots[3]`, and what is `slots.length`?
- `null` and 3
- [x] `0` and 4
- an exception and 4
- `0` and 3
> New `int` arrays are filled with `0`, and `length` is the number of slots, not the last index.
:::
