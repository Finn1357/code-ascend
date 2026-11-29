---
id: dataclasses-and-type-hints
title: Dataclasses & Type Hints
skills: [py.dataclasses, py.classes]
minutes: 13
summary: Describe data with type hints, let @dataclass write __init__, __repr__ and __eq__ for you, and make values immutable with frozen=True.
---

Many classes exist only to hold data: a crate with an id and a weight, a reading with a time and a value. Writing `__init__`, a readable `__repr__` and `__eq__` by hand for each of them is repetitive and easy to get wrong. **Dataclasses** generate them from a list of fields — and **type hints** document what each field holds.

## Type hints

```python run
def landing_fee(tonnes: float, priority: bool = False) -> int:
    fee = round(tonnes * 12)
    return fee * 2 if priority else fee

print(landing_fee(3.5), landing_fee(3.5, priority=True))
print(landing_fee.__annotations__)
```

```output
42 84
{'tonnes': <class 'float'>, 'priority': <class 'bool'>, 'return': <class 'int'>}
```

Hints like `tonnes: float` and `-> int` say what a function expects and returns. Python itself does **not** check them at run time — editors and tools like mypy do. They are documentation that tools can verify.

## @dataclass

```python run
from dataclasses import dataclass, field

@dataclass
class Crate:
    id: str
    weight: float
    fragile: bool = False
    tags: list[str] = field(default_factory=list)

a = Crate("C-1", 4.5)
b = Crate("C-1", 4.5)
print(a)
print(a == b, a is b)
a.tags.append("cold")
print(a.tags, b.tags)
```

```output
Crate(id='C-1', weight=4.5, fragile=False, tags=[])
True False
['cold'] []
```

:::breakdown
```python
tags: list[str] = field(default_factory=list)
```
- `tags:` — a field of the dataclass; it becomes a parameter of the generated `__init__`.
- `list[str]` — the type hint: a list of strings.
- `field(` — configures the field instead of giving a plain default …
- `default_factory=list` — … call `list()` for **every new object**, so each crate gets its own list.
:::

From the field list, `@dataclass` writes `__init__` (in field order, with the defaults), `__repr__` (the readable `Crate(id='C-1', …)`) and `__eq__` (compares the fields, not the identity).

## Frozen dataclasses

```python run
from dataclasses import dataclass, replace

@dataclass(frozen=True)
class Reading:
    sensor: str
    value: float

r = Reading("T1", 21.5)
warmer = replace(r, value=23.0)
print(r, warmer)
try:
    r.value = 99
except Exception as error:
    print(type(error).__name__)
```

```output
Reading(sensor='T1', value=21.5) Reading(sensor='T1', value=23.0)
FrozenInstanceError
```

`frozen=True` makes the objects immutable: assigning a field raises `FrozenInstanceError`. To "change" one, create a modified copy with `dataclasses.replace`. Frozen dataclasses can be dictionary keys and set members.

## Common mistakes

:::mistake
**A list as a plain default.** `tags: list[str] = []` in a dataclass raises `ValueError: mutable default <class 'list'> for field tags is not allowed` — Python protects you from the shared-list bug. Use `field(default_factory=list)`.
:::

:::mistake
**Believing hints are checked.** `Crate(id=7, weight="heavy")` runs without complaint: hints are not enforced at run time. Validate data at the border (for example in `__post_init__`) when it comes from outside.
:::

:::mistake
**Fields without defaults after fields with defaults.** `fragile: bool = False` followed by `weight: float` is a `TypeError` — just like in a function signature, required parameters must come first.
:::

:::check
? What does `@dataclass` generate from the field list?
- only `__init__`
- [x] `__init__`, `__repr__` and `__eq__`
- a database table
- type checks for every field
> The default set is `__init__`, `__repr__` and `__eq__`; ordering and hashing can be switched on with options.
:::

:::check
? `Crate("C-1", 4.5) == Crate("C-1", 4.5)` for a dataclass `Crate` — the result?
- `False` — they are two different objects
- [x] `True` — dataclasses compare their fields
- an error
- it depends on `frozen`
> The generated `__eq__` compares field by field. `is` would still be `False`.
:::
