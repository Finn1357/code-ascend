---
id: dictionaries
title: Dictionaries
skills: [py.dicts]
minutes: 10
summary: Map keys to values to count, group and look things up instantly.
---

A **dictionary** (`dict`) maps **keys** to **values**. Instead of asking "what is at position 3?", you ask "what belongs to `chip`?".

```python run
inventory = {"chip": 3, "cable": 10}
print(inventory["chip"])
inventory["drone"] = 1
inventory["chip"] += 2
print(inventory)
print("cable" in inventory)
print(inventory.get("laser", 0))
```

```output
3
{'chip': 5, 'cable': 10, 'drone': 1}
True
0
```

- `d[key] = value` adds or overwrites an entry.
- `d[key]` raises a `KeyError` if the key does not exist.
- `d.get(key, default)` returns `default` instead of crashing.
- `key in d` checks whether a key exists.

## Looping over a dictionary

```python run
prices = {"chip": 120, "cable": 15}
for item, price in prices.items():
    print(f"{item}: {price} cr")
for item in sorted(prices):
    print(item)
```

```output
chip: 120 cr
cable: 15 cr
cable
chip
```

`.items()` yields `(key, value)` pairs — values in parentheses are called **tuples**, and Python can unpack them straight into two variables. `sorted(d)` gives you the keys in order.

## Pattern: counting

```python run
counts = {}
for word in ["red", "blue", "red", "red"]:
    counts[word] = counts.get(word, 0) + 1
print(counts)
```

```output
{'red': 3, 'blue': 1}
```

## Pattern: grouping

```python run
groups = {}
for name, team in [("Nova", "A"), ("Kai", "B"), ("Zed", "A")]:
    if team not in groups:
        groups[team] = []
    groups[team].append(name)
print(groups)
```

```output
{'A': ['Nova', 'Zed'], 'B': ['Kai']}
```

:::tip
Looking up a key in a dict is fast no matter how big the dict is. Searching a list means checking element after element. You will see why that matters in the Systems module.
:::

:::check
? What does `{"a": 1}.get("b", 5)` return?
- None
- [x] 5
- 1
- A KeyError
> `get` returns the default when the key is missing.
:::

:::check
? What happens on `d = {}` followed by `d["x"] += 1`?
- d becomes {"x": 1}
- [x] A KeyError is raised
- d becomes {"x": 0}
- Nothing
> `+=` first reads `d["x"]`, which does not exist. Use `d["x"] = d.get("x", 0) + 1`.
:::

:::check
? Which code counts how often each letter appears in `word`?
- [x] `for c in word: counts[c] = counts.get(c, 0) + 1`
- `for c in word: counts[c] = 1`
- `counts = len(word)`
- `for c in word: counts.append(c)`
> Start from 0 for unseen keys and add one each time.
:::
