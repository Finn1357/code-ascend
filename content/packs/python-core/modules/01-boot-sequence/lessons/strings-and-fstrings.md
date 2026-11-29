---
id: strings-and-fstrings
title: Strings & f-strings
skills: [py.strings]
minutes: 10
summary: Slice text, transform it with methods and build clean output with f-strings.
---

Strings are sequences of characters, and every character has a position — an **index** — starting at `0`. Negative indexes count from the end.

```python run
signal = "NEON-GRID"
print(signal[0])
print(signal[-1])
print(signal[0:4])
print(signal[5:])
print(len(signal))
```

```output
N
D
NEON
GRID
9
```

A **slice** `signal[start:end]` includes `start` but stops *before* `end`. Leave out a side to go to the beginning or the end.

## Methods

Strings come with built-in methods. They never change the original string — strings are **immutable** — they return a new one.

```python run
raw = "  Hello, Grid  "
print(raw.strip())
print(raw.strip().upper())
print(raw.strip().replace("Grid", "Operator"))
print(raw)
```

```output
Hello, Grid
HELLO, GRID
Hello, Operator
  Hello, Grid
```

The last line proves it: `raw` still has its spaces. If you want to keep a result, assign it: `clean = raw.strip()`.

## f-strings: formatted output

Put an `f` before the quotes and you can drop values straight into the text with `{ }`. After a colon you can control the format.

```python run
name = "Nova"
credits = 1250.5
print(f"{name} has {credits} credits")
print(f"{name} has {credits:.2f} credits")
print(f"[{name:>8}]")
print(f"ID-{7:03d}")
```

```output
Nova has 1250.5 credits
Nova has 1250.50 credits
[    Nova]
ID-007
```

- `:.2f` — a float with exactly 2 decimals
- `:>8` — right-align in a field 8 characters wide
- `:03d` — an integer padded with zeros to 3 digits

:::breakdown
```python
print(f"{name} has {credits:.2f} credits")
```
- `f"` — the `f` before the quotes turns on f-string mode: braces are now holes for values.
- `{name}` — a replacement field: Python evaluates `name` and inserts the text `Nova`.
- `has` — everything outside braces is plain text and copied exactly, spaces included.
- `{credits` — the second field starts with the value to insert …
- `:.2f}` — … and after the colon comes the format: `.2` digits after the point, type `f` (fixed-point).
:::

:::mistake
**`"level " + 3` instead of an f-string.** `+` joins text with text only; a number on one side raises `TypeError: can only concatenate str (not "int") to str`. Either convert (`"level " + str(3)`) or — usually clearer — write `f"level {3}"`.
:::

The lesson *The Format Mini-Language* later in this module takes every part of a format spec apart.

:::tip
f-strings convert values to text for you, so `f"level {3}"` works where `"level " + 3` fails.
:::

:::check
? What does `"python"[1:3]` evaluate to?
- "pyt"
- [x] "yt"
- "yth"
- "py"
> Index 1 is `y`, and the slice stops before index 3, so you get `"yt"`.
:::

:::check
? After `s = "grid"` and `s.upper()`, what is `s`?
- "GRID"
- [x] "grid"
- None
- An error
> Strings are immutable. `upper()` returns a new string; `s` is unchanged unless you assign the result.
:::

:::check
? Which f-string produces `Score: 007`?
- f"Score: {7:3d}"
- [x] f"Score: {7:03d}"
- f"Score: {7:.3f}"
- f"Score: 00{7}"
> `:03d` pads an integer with zeros to a width of 3. (The last option prints `007` too, but only for single digits — it is not a format.)
:::
