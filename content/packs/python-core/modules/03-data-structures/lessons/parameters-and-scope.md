---
id: parameters-and-scope
title: Parameters & Scope
skills: [py.parameters, py.functions]
minutes: 14
summary: Defaults, keyword arguments, *args and **kwargs, keyword-only parameters — and where a variable is visible.
---

A function with one fixed list of parameters is easy to write and annoying to use: every caller must pass everything, in the right order. Python gives functions flexible **parameters** — defaults, names, "any number of" — so a call says exactly what it means.

## Defaults and keyword arguments

```python run
def scan(sector, depth=3, verbose=False):
    return f"sector {sector} · depth {depth}" + (" · verbose" if verbose else "")

print(scan(7))
print(scan(7, 5))
print(scan(7, verbose=True))
print(scan(depth=1, sector=2))
```

```output
sector 7 · depth 3
sector 7 · depth 5
sector 7 · depth 3 · verbose
sector 2 · depth 1
```

Arguments can be passed by **position** or by **name**. Named (keyword) arguments make calls readable — `verbose=True` says more than a bare `True` — and their order does not matter.

## Any number of arguments

:::breakdown
```python
def log(message, *tags, level="INFO", **fields):
```
- `message` — a normal parameter: required, by position or by name.
- `*tags` — collects any **extra positional** arguments into a tuple.
- `level="INFO"` — after `*tags` it can only be passed **by name**: a keyword-only parameter with a default.
- `**fields` — collects any **extra keyword** arguments into a dictionary.
:::

```python run
def log(message, *tags, level="INFO", **fields):
    extra = " ".join(f"{key}={value}" for key, value in sorted(fields.items()))
    return f"[{level}] {message} {' '.join('#' + t for t in tags)} {extra}".strip()

print(log("relay up"))
print(log("relay down", "grid", "night", level="WARN", relay=7, load=97))
```

```output
[INFO] relay up
[WARN] relay down #grid #night load=97 relay=7
```

A bare `*` makes every parameter after it keyword-only — useful for flags that would be unreadable as positional arguments: `def connect(host, *, retries=3, timeout=10)`.

## Scope: where a name lives

```python run
crew = "global crew"

def outer():
    crew = "outer crew"
    def inner():
        return crew
    return inner()

print(outer(), "|", crew)

def counter():
    count = 0
    def tick():
        nonlocal count
        count += 1
        return count
    return tick

tick = counter()
print(tick(), tick(), tick())
```

```output
outer crew | global crew
1 2 3
```

Python looks a name up in this order: **L**ocal (the function), **E**nclosing (surrounding functions), **G**lobal (the module), **B**uilt-in — *LEGB*. Assigning to a name inside a function makes it local; `nonlocal` (enclosing) and `global` (module) say otherwise. Prefer returning values over changing globals.

## Common mistakes

:::mistake
**A mutable default.** `def add_scan(reading, log=[])` creates the list **once**, when `def` runs — every call without `log` shares it, so values pile up between calls. Use `None` as the default and create the list inside: `if log is None: log = []`. (The *Growing Scan Count* case in Field Ops is exactly this bug.)
:::

:::mistake
**`UnboundLocalError`.** `count += 1` inside a function, with `count` defined outside, fails: the assignment makes `count` local, and the local one has no value yet. Pass the value in and return the new one — or, inside a closure, declare `nonlocal count`.
:::

:::mistake
**Positional arguments after keyword arguments.** `scan(sector=7, 5)` is a `SyntaxError`. Once a call uses names, everything after must be named too.
:::

:::check
? `def f(a, *rest, flag=False, **opts)` — in `f(1, 2, 3, flag=True, x=9)`, what is `rest`?
- `[2, 3]`
- [x] `(2, 3)`
- `(1, 2, 3)`
- `{"x": 9}`
> `*rest` collects the extra **positional** arguments into a tuple. `x=9` goes into `opts`.
:::

:::check
? Why is `def add(item, bag=[])` dangerous?
- Lists cannot be default values
- [x] The default list is created once and shared by every call that does not pass `bag`
- `bag` is always empty
- It only works with keyword arguments
> Defaults are evaluated when `def` runs. Use `bag=None` and create the list inside.
:::
