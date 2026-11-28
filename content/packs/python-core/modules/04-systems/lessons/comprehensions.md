---
id: comprehensions
title: Comprehensions
skills: [py.comprehensions]
minutes: 8
summary: Build lists and dicts from other collections in a single, readable expression.
---

You have written this loop many times: start with an empty list, loop, append. A **list comprehension** expresses the same idea in one line.

```python run
squares = []
for n in range(1, 6):
    squares.append(n * n)
print(squares)

squares = [n * n for n in range(1, 6)]
print(squares)
```

```output
[1, 4, 9, 16, 25]
[1, 4, 9, 16, 25]
```

Read it as: *"n times n, for every n in range(1, 6)"*.

## Filtering

Add `if` at the end to keep only some elements:

```python run
evens = [n for n in range(10) if n % 2 == 0]
print(evens)
names = ["nova", "kai", "zed"]
print([name.upper() for name in names if len(name) == 3])
```

```output
[0, 2, 4, 6, 8]
['KAI', 'ZED']
```

## Dict comprehensions

Curly braces with `key: value` build a dictionary:

```python run
names = ["nova", "kai"]
lengths = {name: len(name) for name in names}
print(lengths)
prices = {"chip": 120, "cable": 15}
discounted = {item: price // 2 for item, price in prices.items()}
print(discounted)
```

```output
{'nova': 4, 'kai': 3}
{'chip': 60, 'cable': 7}
```

:::tip
Use comprehensions for simple *transform* and *filter* steps. If you need several statements, `try`/`except`, or the logic doesn't fit comfortably on one line, a normal loop is clearer.
:::

:::check
? What does `[c for c in "grid" if c != "i"]` produce?
- "grd"
- [x] ['g', 'r', 'd']
- ['g', 'r', 'i', 'd']
- ['i']
> It iterates over the characters and keeps every character except `"i"`.
:::

:::check
? Which expression builds `{1: 1, 2: 4, 3: 9}`?
- [n: n * n for n in range(1, 4)]
- [x] {n: n * n for n in range(1, 4)}
- {n * n for n in range(1, 4)}
- dict(n * n for n in range(4))
> Curly braces with `key: value` make a dict comprehension. Without the colon you get a set.
:::
