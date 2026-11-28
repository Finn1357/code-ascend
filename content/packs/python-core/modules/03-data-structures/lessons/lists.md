---
id: lists
title: Lists
skills: [py.lists]
minutes: 10
summary: Store ordered collections, change them in place and avoid the aliasing trap.
---

A **list** holds values in order. Unlike strings, lists are **mutable** — you can change them after creating them.

```python run
crew = ["Nova", "Kai"]
crew.append("Zed")
print(crew)
print(crew[0], len(crew))
print("Kai" in crew)
```

```output
['Nova', 'Kai', 'Zed']
Nova 3
True
```

Indexing and slicing work exactly like with strings: `crew[-1]` is the last element, `crew[1:]` everything after the first.

## Useful operations

```python run
scores = [31, 7, 19]
print(sorted(scores))
print(scores)
scores.sort()
print(scores)
print(scores.pop())
print(scores)
```

```output
[7, 19, 31]
[31, 7, 19]
[7, 19, 31]
31
[7, 19]
```

- `sorted(lst)` returns a **new** sorted list and leaves the original alone.
- `lst.sort()` sorts **in place** and returns `None`.
- `lst.pop()` removes and returns the last element; `lst.remove(x)` removes the first `x`.

## Building lists in a loop

```python run
evens = []
for n in range(1, 7):
    if n % 2 == 0:
        evens.append(n)
print(evens)
print(" | ".join(["NEON", "GRID", "CORE"]))
```

```output
[2, 4, 6]
NEON | GRID | CORE
```

`" | ".join(list_of_strings)` glues strings together with a separator — the clean way to avoid trailing spaces.

## The aliasing trap

Assignment never copies a list. It gives the **same** list a second name.

```python run
a = [1, 2, 3]
b = a
b.append(4)
print(a)
c = a.copy()
c.append(5)
print(a)
print(c)
```

```output
[1, 2, 3, 4]
[1, 2, 3, 4]
[1, 2, 3, 4, 5]
```

`b` is an alias: changing `b` changes `a`. `a.copy()` (or `a[:]`, or `list(a)`) creates an independent copy.

:::warning
The same trap hides in function defaults. A default value like `def f(items=[])` is created **once**, when the function is defined — every call without an argument shares that single list. Use `items=None` and create the list inside the function instead.
:::

:::check
? After `a = [1, 2]`, `b = a` and `b.append(3)`, what is `a`?
- [1, 2]
- [x] [1, 2, 3]
- [3]
- An error
> `b = a` does not copy — both names point to the same list.
:::

:::check
? What is the difference between `sorted(x)` and `x.sort()`?
- There is none
- [x] `sorted(x)` returns a new list; `x.sort()` changes `x` and returns `None`
- `x.sort()` returns a new list; `sorted(x)` changes `x`
- `sorted` only works on numbers
> Use `sorted()` when you want to keep the original order around.
:::

:::check
? What does `"-".join(["a", "b", "c"])` return?
- ["a-b-c"]
- "a-b-c-"
- [x] "a-b-c"
- "abc"
> `join` puts the separator only *between* elements.
:::
