---
id: loops
title: Loops
skills: [java.loops]
minutes: 14
summary: The counting for loop, the for-each loop, while, break and continue — and StringBuilder for building text in a loop.
---

Loops repeat a block. Java has three you will use constantly: the **counting `for`** when you need the index, the **for-each loop** when you only need the elements, and **`while`** when you do not know in advance how often it runs.

```java run
public class Countdown {
    public static void main(String[] args) {
        for (int i = 3; i > 0; i--) {
            System.out.print(i + " ");
        }
        System.out.println("launch");

        int[] readings = {4, 9, 2, 7};
        int total = 0;
        for (int reading : readings) {
            total += reading;
        }
        System.out.println("total " + total);

        int fuel = 10;
        int burns = 0;
        while (fuel >= 3) {
            fuel -= 3;
            burns++;
        }
        System.out.println(burns + " burns, " + fuel + " left");
    }
}
```

```output
?fill
```

:::breakdown
```java
for (int i = 3; i > 0; i--) {
```
- `int i = 3` — runs once before the loop: the counter starts at 3.
- `i > 0` — checked before every round; the loop ends as soon as it is `false`.
- `i--` — runs after every round: the counter goes down by one.
:::

The for-each loop `for (int reading : readings)` reads as "for every reading in readings". It works for arrays and for every collection (lists, sets). It has no index — when you need the position or want to look at the neighbour, use the counting loop.

## break and continue

`continue` skips the rest of the current round; `break` leaves the loop completely.

```java run
public class FrameFilter {
    public static void main(String[] args) {
        String[] frames = {"ok", "noise", "ok", "STOP", "ok"};
        int kept = 0;
        for (String frame : frames) {
            if (frame.equals("noise")) continue;
            if (frame.equals("STOP")) break;
            kept++;
        }
        System.out.println("kept " + kept);
    }
}
```

```output
?fill
```

## Building text in a loop

`String` objects never change — every `+` creates a new string. In a loop that adds piece by piece, use a `StringBuilder` and turn it into a `String` at the end.

```java run
public class Bars {
    static String bars(int strength) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 5; i++) {
            sb.append(i < strength ? '|' : '.');
        }
        return sb.toString();
    }

    public static void main(String[] args) {
        System.out.println(bars(3));
        System.out.println(bars(0));
    }
}
```

```output
?fill
```

:::mistake
**`<=` with `length`.** Indices run from `0` to `length - 1`. `for (int i = 0; i <= items.length; i++)` reads one element past the end and throws `ArrayIndexOutOfBoundsException` in the last round. Write `i < items.length` — or use the for-each loop, which cannot get the bounds wrong.
:::

:::try
Press **Experiment** on the `FrameFilter` block and swap `continue` and `break`. Predict the new number before you run it.
:::

| Loop | Use it when | Example |
|---|---|---|
| `for (int i = 0; i < n; i++)` | you need the index or a neighbour | compare `a[i]` with `a[i - 1]` |
| `for (T item : items)` | you only need each element | sum, count, search |
| `while (condition)` | the number of rounds is unknown | retry until it works |

:::check
? How many times does `for (int i = 0; i < 10; i += 3)` run its body?
- 3
- [x] 4
- 10
- endlessly
> `i` takes the values 0, 3, 6 and 9; at 12 the condition is false.
:::
