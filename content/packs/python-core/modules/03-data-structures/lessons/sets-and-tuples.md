---
id: sets-and-tuples
title: Sets & Tuples
skills: [py.collections, py.lists]
minutes: 12
summary: Tuples for fixed groups of values, sets for unique members and fast membership tests — and the set algebra that answers "who is in both?".
---

Lists and dictionaries cover most data. Two more collections make some jobs much simpler: a **tuple** is a fixed group of values that belong together (a coordinate, a row, a date), and a **set** is a bag of **unique** values that answers "is this in there?" instantly.

## Tuples: fixed groups

```python run
position = (12, -4)
x, y = position
print(x, y)

def min_max(values):
    return min(values), max(values)

low, high = min_max([7, 3, 9])
print(low, high)

a, b = 1, 2
a, b = b, a
print(a, b)
```

```output
12 -4
3 9
2 1
```

A tuple is written with commas (the parentheses are often optional) and cannot be changed after it is created. Returning several values from a function really returns *one* tuple, which you unpack on the left.

:::breakdown
```python
name, *ranks, last = ("ada", 3, 4, 5, "end")
```
- `name,` — the first value goes into `name`.
- `*ranks,` — the star **collects** everything that is left over in the middle, as a list: `[3, 4, 5]`.
- `last` — the last value.
- `= ("ada", 3, 4, 5, "end")` — a tuple of five values; the number of names (plus the starred one) must fit.
:::

## Sets: unique members

```python run
scans = ["RELAY-7", "RELAY-2", "RELAY-7", "RELAY-9", "RELAY-2"]
unique = set(scans)
print(len(scans), len(unique))
print("RELAY-9" in unique, "RELAY-1" in unique)
print(sorted(unique))
```

```output
5 3
True False
['RELAY-2', 'RELAY-7', 'RELAY-9']
```

A set throws duplicates away and has **no order** — `sorted()` turns it into a list when you need a stable output. Membership (`in`) is fast no matter how big the set is; on a list it has to look at every element.

## Set algebra

```python run
day = {"ada", "kai", "ix", "vex"}
night = {"kai", "nova", "vex"}
print(sorted(day & night))
print(sorted(day | night))
print(sorted(day - night))
print(sorted(day ^ night))
```

```output
['kai', 'vex']
['ada', 'ix', 'kai', 'nova', 'vex']
['ada', 'ix']
['ada', 'ix', 'nova']
```

| Operator | Meaning | Method |
|---|---|---|
| `a & b` | in both (intersection) | `a.intersection(b)` |
| `a \| b` | in either (union) | `a.union(b)` |
| `a - b` | in `a` but not in `b` | `a.difference(b)` |
| `a ^ b` | in exactly one | `a.symmetric_difference(b)` |

:::try
Press **Experiment** on the block above and add `"ada"` to `night`. Which of the four lines change — and why does `day ^ night` shrink?
:::

## Common mistakes

:::mistake
**`{}` is not an empty set.** `{}` creates an empty **dictionary**. An empty set is `set()`. `{1, 2}` with values is a set, `{"a": 1}` with colons is a dict.
:::

:::mistake
**A tuple of one needs a comma.** `(5)` is just the number 5 in parentheses. A one-element tuple is `(5,)` — the comma makes the tuple, not the parentheses.
:::

:::mistake
**Relying on set order.** `print(set(scans))` may show the elements in any order, and that order can change between runs. Sort before you show, compare or test.
:::

:::check
? What is `len({"a", "b", "a", "c", "b"})`?
- 5
- [x] 3
- 2
- an error
> A set keeps each value once: `a`, `b`, `c`.
:::

:::check
? Who is on the day shift but not on the night shift?
- `day & night`
- `day | night`
- [x] `day - night`
- `night - day`
> The difference `a - b` keeps the members of `a` that are not in `b`.
:::
