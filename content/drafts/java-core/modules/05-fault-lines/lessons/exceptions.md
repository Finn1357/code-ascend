---
id: exceptions
title: Exceptions
skills: [java.exceptions]
minutes: 16
summary: How Java reports failures — try, catch, finally and throw, the order of catch blocks, checked versus unchecked exceptions, and your own exception types.
---

When something goes wrong — text that is not a number, an index past the end, a missing file — Java **throws an exception**. It travels up through the calling methods until a `catch` block handles it; if nobody does, the program stops with a stack trace.

```java run
public class Faults {
    static int parsePower(String raw) {
        int value = Integer.parseInt(raw.trim());
        if (value < 0 || value > 100) {
            throw new IllegalArgumentException("power out of range: " + value);
        }
        return value;
    }

    public static void main(String[] args) {
        String[] inputs = {" 42", "abc", "250"};
        for (String input : inputs) {
            try {
                System.out.println("power " + parsePower(input));
            } catch (NumberFormatException e) {
                System.out.println("not a number");
            } catch (IllegalArgumentException e) {
                System.out.println("rejected: " + e.getMessage());
            } finally {
                System.out.println("-- checked");
            }
        }
    }
}
```

```output
?fill
```

- `throw new IllegalArgumentException("…")` reports a problem with a message. The method stops right there.
- `catch` blocks are tried **in order**; the first one whose type matches handles the exception.
- `finally` runs in every case — after a normal end, after a `catch`, even after a `return`. It is the place for clean-up.

:::mistake
**A general `catch` before a specific one.** `NumberFormatException` is a subclass of `IllegalArgumentException`. If `catch (IllegalArgumentException e)` came first, it would catch both — and the more specific block after it could never run, so the compiler rejects that order. Write specific exceptions first.
:::

## Checked and unchecked

Java has two families of exceptions. **Unchecked** exceptions (`RuntimeException` and its subclasses: `IllegalArgumentException`, `NullPointerException`, `ArrayIndexOutOfBoundsException` …) usually mean a bug or invalid input. **Checked** exceptions (like `IOException`) mean something outside your program can fail — the compiler forces every caller to either catch them or declare them with `throws`.

```java run
import java.io.IOException;

public class Checked {
    static String readSensor(boolean online) throws IOException {
        if (!online) throw new IOException("sensor offline");
        return "21.5";
    }

    public static void main(String[] args) {
        try {
            System.out.println(readSensor(true));
            System.out.println(readSensor(false));
            System.out.println("never printed");
        } catch (IOException e) {
            System.out.println("caught " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
    }
}
```

```output
?fill
```

:::breakdown
```java
static String readSensor(boolean online) throws IOException {
```
- `String` — what the method returns when everything works.
- `throws IOException` — part of the method's contract: it may fail with a checked `IOException`, and every caller must deal with that.
:::

## Your own exception types

A custom exception gives a failure a name the rest of the program can catch precisely. Extend `RuntimeException` for an unchecked one.

```java run
public class Custom {
    static class OverheatException extends RuntimeException {
        OverheatException(int temperature) {
            super("core at " + temperature + " degrees");
        }
    }

    static void check(int temperature) {
        if (temperature > 90) throw new OverheatException(temperature);
        System.out.println(temperature + " ok");
    }

    public static void main(String[] args) {
        try {
            check(70);
            check(95);
            check(80);
        } catch (OverheatException e) {
            System.out.println("ALARM: " + e.getMessage());
        }
    }
}
```

```output
?fill
```

:::mistake
**Swallowing exceptions.** `catch (Exception e) { }` makes the error disappear — and with it every clue. The program carries on with wrong data and fails somewhere else, much later. Catch only what you can really handle, and when you cannot, let the exception travel on or rethrow it with a clear message: `throw new IllegalArgumentException("invalid reading: " + raw, e);`.
:::

:::try
Press **Experiment** on the `Faults` block and swap the two `catch` blocks. Read the compiler message.
:::

:::check
? A method calls `Integer.parseInt("x")` inside `try { … } finally { System.out.println("done"); }` without any `catch`. What happens?
- nothing is printed, the exception is ignored
- [x] `done` is printed, then the exception continues to the caller
- `done` is printed and the exception is gone
- it does not compile
> `finally` always runs, but it does not handle the exception — without a matching `catch`, the exception keeps travelling up.
:::
