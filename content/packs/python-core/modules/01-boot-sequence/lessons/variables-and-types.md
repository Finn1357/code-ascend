---
id: variables-and-types
title: Variables & Types
skills: [py.variables]
minutes: 8
summary: Give values names, change them, and learn why "40" and 40 are not the same thing.
---

A **variable** is a name that points to a value. You create one with `=`, which in Python means *assign*, not *equals*.

```python run
callsign = "Nova"
level = 3
print(callsign, "is level", level)
level = level + 1
print(callsign, "is level", level)
```

```output
Nova is level 3
Nova is level 4
```

`level = level + 1` reads right to left: take the current value of `level`, add 1, store the result back under the name `level`.

:::tip
Good variable names describe what the value **means**: `credits`, `max_speed`, `player_name`. Python style uses `snake_case` — lowercase words joined by underscores.
:::

## Every value has a type

The type decides what you can do with a value. The four types you will meet constantly:

```python run
print(type(42))
print(type(3.14))
print(type("42"))
print(type(True))
```

```output
<class 'int'>
<class 'float'>
<class 'str'>
<class 'bool'>
```

- `int` — whole numbers: `7`, `-3`, `9000`
- `float` — numbers with a decimal point: `3.14`, `0.5`
- `str` — text, always in quotes: `"Nova"`, `'42'`
- `bool` — truth values: `True` or `False`

## Converting between types

`"40"` is text that happens to contain digits. To calculate with it, convert it with `int()`. To glue a number into text, convert it with `str()`.

```python run
text = "40"
number = int(text)
print(number + 5)
print(text + "5")
print(str(7) + " lives left")
```

```output
45
405
7 lives left
```

`+` means *add* for numbers but *join* for strings. Mixing them — `"level " + 3` — raises a `TypeError`, because Python refuses to guess what you meant.

:::warning
`input()` always returns a **string**, even if the user types digits. Convert it before calculating: `age = int(input())`.
:::

## Division has two flavours

```python run
print(7 / 2)
print(7 // 2)
print(7 % 2)
```

```output
3.5
3
1
```

`/` always produces a float. `//` divides and drops the remainder. `%` gives you only the remainder — handy for "is this even?" checks.

:::check
? What is the type of `"3.5"`?
- float
- [x] str
- int
- bool
> The quotes make it a string. `float("3.5")` would convert it to a float.
:::

:::check
? What does `int("8") + 2` evaluate to?
- "82"
- [x] 10
- An error
- "10"
> `int("8")` converts the string to the number 8, and 8 + 2 is 10.
:::

:::check
? Which expression raises a `TypeError`?
- str(3) + "3"
- 3 + 3
- [x] "3" + 3
- int("3") + 3
> You cannot add a string and an integer. Convert one of them first.
:::
