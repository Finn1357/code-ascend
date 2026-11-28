---
id: thinking-in-complexity
title: Thinking in Complexity
skills: [core.algorithms]
minutes: 10
summary: Predict how code slows down as data grows — and pick data structures that scale.
---

Two programs can give identical results and still differ by a factor of a thousand in speed. The difference is usually **how the amount of work grows** with the size of the input.

## Counting the work

Comparing every element with every other element means nested loops:

```python run
def count_pair_checks(n):
    checks = 0
    for i in range(n):
        for j in range(i + 1, n):
            checks += 1
    return checks

for n in [10, 100, 1000]:
    print(n, count_pair_checks(n))
```

```output
10 45
100 4950
1000 499500
```

Ten times more data → about **a hundred times** more work. That pattern is called *quadratic* growth, written **O(n²)**. A single loop over the data is *linear*, **O(n)**: ten times the data, ten times the work.

## Membership: list versus set

`x in some_list` checks the elements one by one — O(n) for every lookup. A **set** (like a dict's keys) jumps straight to the answer — roughly constant time, O(1).

```python run
seen = set()
for code in ["a7", "b2", "a7", "c9"]:
    if code in seen:
        print("duplicate:", code)
    seen.add(code)
print(sorted(seen))
```

```output
duplicate: a7
['a7', 'b2', 'c9']
```

- `set()` creates an empty set (`{}` would be an empty dict).
- `s.add(x)` adds an element; duplicates are ignored automatically.

## Rules of thumb

- A loop inside a loop over the same data is a warning sign for large inputs.
- Repeated `in` checks on a list inside a loop are a hidden nested loop.
- Replace them with a set or dict when you only need "have I seen this?" or "what belongs to this key?".

:::nexus
Measure, don't guess. In CODE//ASCEND every test shows its runtime — compare before and after you optimise.
:::

:::check
? An O(n²) algorithm takes 1 second for 1 000 items. Roughly how long for 10 000 items?
- 10 seconds
- [x] 100 seconds
- 2 seconds
- 1 second
> Ten times the input means 10² = 100 times the work.
:::

:::check
? Why is `if x in seen` faster when `seen` is a set rather than a list?
- Sets are sorted
- [x] Sets look elements up directly instead of scanning every element
- Lists cannot contain duplicates
- It is not faster
> Membership tests on sets (and dict keys) take roughly constant time.
:::
