---
id: format-spec
title: The Format Mini-Language
skills: [py.formatting, py.strings]
minutes: 14
summary: Control width, alignment, padding, decimals, signs and percentages — with f-strings and format().
---

A sensor reports `87.456123`, a channel is `7`, a balance is `1250.5`. Correct values — and unreadable on a status board, in a log or on a receipt. Every program that shows numbers to people needs them in a **fixed shape**: always one decimal, always two digits, always right-aligned.

Python has one small language for exactly this, the **format specification**. f-strings and `str.format()` both speak it.

## Two spellings, one language

```python run
strength = 87.456
channel = 7
print("{:.1f}%".format(strength))
print("CH-{:02d}".format(channel))
print(f"{strength:.1f}%")
print(f"CH-{channel:02d}")
```

```output
87.5%
CH-07
87.5%
CH-07
```

Both spellings produce the same text. Take them apart piece by piece:

:::breakdown
```python
strength_text = "{:.1f}%".format(strength)
```
- `{` — opens a **replacement field**: a hole in the text where a value will go.
- `:` — separates *which* value from *how* to show it. Nothing before the colon means "the next argument of `format()`".
- `.1` — **precision**: exactly one digit after the decimal point, rounded.
- `f}` — the **type** `f` (fixed-point decimal number); `}` closes the field.
- `%` — plain text outside the braces is copied as it is. This `%` is just a character, not a format.
- `.format(strength)` — fills the fields in order with the arguments.
:::

:::breakdown
```python
channel_text = f"CH-{channel:02d}"
```
- `f"` — the `f` prefix makes this an **f-string**: the value is written directly into the braces.
- `CH-` — fixed text, copied unchanged.
- `{channel` — the value to show. Any expression works here: a variable, `channel + 1`, `name.upper()`.
- `:` — from here on: the format specification.
- `0` — fill with zeros instead of spaces (only for numbers).
- `2` — **minimum width**: at least two characters. Wider values are never cut.
- `d` — the type `d`: a decimal integer.
- `}` — closes the field.
:::

## The full anatomy

A format spec has optional parts in a fixed order: `[fill][align][sign][0][width][,][.precision][type]`.

| Part | Examples | Meaning |
|---|---|---|
| align | `<` `>` `^` | left, right, centred in the width |
| fill | `*>8` | the character before the align sign fills the gap |
| sign | `+` | always show a sign, also for positive numbers |
| width | `8` | minimum number of characters |
| `,` | `,` | thousands separator |
| precision | `.2` | digits after the point (`f`, `%`) |
| type | `d` `f` `%` `s` | integer, fixed-point, percentage, string |

```python run
value = 3.14159
print(f"[{value:.2f}]")
print(f"[{value:8.2f}]")
print(f"[{value:<8.2f}]")
print(f"[{value:^8.2f}]")
print(f"[{value:*>8.2f}]")
print(f"[{42:+d}] [{-42:+d}]")
print(f"[{1234567:,}]")
print(f"[{0.256:.1%}]")
```

```output
[3.14]
[    3.14]
[3.14    ]
[  3.14  ]
[****3.14]
[+42] [-42]
[1,234,567]
[25.6%]
```

Numbers are right-aligned by default, text is left-aligned. `%` multiplies by 100 and adds the percent sign — `0.256` becomes `25.6%`.

## Same shape, different values

The point of a format is that **every** value gets the same shape. A loop over readings makes a table:

```python run
readings = [("nova", 87.456, 7), ("kai", 100, 12), ("ix", 3.5, 101)]
for name, strength, channel in readings:
    print(f"{name.upper():<6}|{strength:>7.1f}% | CH-{channel:02d}")
```

```output
NOVA  |   87.5% | CH-07
KAI   |  100.0% | CH-12
IX    |    3.5% | CH-101
```

Look at the last line: `CH-101`. The width `2` is a **minimum** — Python never cuts a value to make it fit. If a column must never grow, check the value before you format it.

:::try
Press **Experiment** on the table above. Add a reading `("vex", 1234.5, 3)` — which column breaks, and which width fixes it? Then change `<6` to `>6` and watch the names move.
:::

## Common mistakes

:::mistake
**A float where `d` expects an integer.** `d` accepts integers only — `7.0` is a float, even though it looks whole, and `"7"` is text. Both raise a `ValueError` the moment the line runs. Convert first (`int(value)`) or use a float format like `.0f`.
:::

```python run
for value in [7, 7.0, "7"]:
    try:
        print(f"CH-{value:02d}")
    except ValueError:
        print(f"{type(value).__name__}: ValueError")
```

```output
CH-07
float: ValueError
str: ValueError
```

:::mistake
**Rounding that looks wrong.** `f"{2.675:.2f}"` shows `2.67`, not `2.68`. The format is not broken: `2.675` cannot be stored exactly as a binary float — the stored number is slightly *below* 2.675, so it rounds down. Dividing does not help either — `267.5 / 100` is a float again. When money must round exactly, work in whole cents (integers) or use `decimal.Decimal`, which stores `"2.675"` exactly.
:::

```python run
from decimal import Decimal, ROUND_HALF_UP

print(f"{2.675:.2f}")
print(f"{2.675:.20f}")
print(f"{267.5 / 100:.2f}")
print(Decimal("2.675").quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
```

```output
2.67
2.67499999999999982236
2.67
2.68
```

:::mistake
**Forgetting the `f`.** `"CH-{channel:02d}"` without the prefix is an ordinary string: it prints the braces literally. Python gives no error — so when braces show up in your output, look for the missing `f` first.
:::

## When format() is the better choice

f-strings are the everyday tool. `str.format()` shines when the template is defined **once** and filled many times — for example a row layout used by several functions. The built-in `format(value, spec)` formats a single value.

```python run
ROW = "{:<8}{:>10,.2f}"
print(ROW.format("rent", 1250.5))
print(ROW.format("power", 87.25))
print(format(0.5, ".0%"))
```

```output
rent      1,250.50
power        87.25
50%
```

:::check
? Which spec turns `5` into `005`?
- `:5d`
- [x] `:03d`
- `:.3d`
- `:>3`
> `0` means "pad with zeros" and `3` is the minimum width. `:>3` would pad with spaces (`  5`).
:::

:::check
? What does `f"{1234.5:,.1f}"` produce?
- `1234.5`
- [x] `1,234.5`
- `1,234.50`
- `1.234,5`
> `,` adds the thousands separator, `.1f` keeps one decimal. Python's format always uses `,` and `.` — locale-specific separators need other tools.
:::

:::check
? `f"CH-{channel:02d}"` with `channel = 345` gives …
- `CH-34`
- `CH-45`
- [x] `CH-345`
- a `ValueError`
> The width is a minimum. Values that are wider are shown in full.
:::
