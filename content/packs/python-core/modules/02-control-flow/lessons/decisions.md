---
id: decisions
title: Decisions
skills: [py.conditionals]
minutes: 8
summary: Compare values, combine conditions and let your program choose a path.
---

Programs become interesting when they react. A **comparison** produces a `bool` — `True` or `False`:

```python run
print(5 > 3)
print(5 == 5.0)
print("a" == "A")
print(3 != 4)
```

```output
True
True
False
True
```

- `==` asks *are these equal?* — a single `=` assigns.
- `!=` means *not equal*. `<`, `>`, `<=`, `>=` compare order.

## if / elif / else

```python run
clearance = 3
if clearance >= 5:
    print("Full access")
elif clearance >= 2:
    print("Partial access")
else:
    print("Access denied")
```

```output
Partial access
```

Python checks the conditions **top to bottom** and runs only the first block whose condition is `True`. The indented lines (4 spaces) belong to the block — indentation is part of Python's grammar, not decoration.

:::warning
Order matters. If you checked `clearance >= 2` first, a clearance of 9 would also land there and never reach "Full access".
:::

## Combining conditions

`and` needs both sides to be `True`, `or` needs at least one, `not` flips a value.

```python run
has_badge = True
clearance = 1
print(has_badge and clearance >= 2)
print(has_badge or clearance >= 2)
print(not has_badge)
```

```output
False
True
False
```

## Returning early

Inside a function, `return` ends the function immediately. That lets you handle special cases first and keep the main logic flat:

```python run
def describe(level):
    if level < 0:
        return "invalid"
    if level == 0:
        return "offline"
    return "online"

print(describe(-1))
print(describe(0))
print(describe(4))
```

```output
invalid
offline
online
```

:::tip
You will learn functions properly in a later module. For now: `def` defines a reusable block, the values in parentheses are its inputs, and `return` hands back the result.
:::

:::check
? With `x = 7`, what does this print? `if x > 5: print("A")` / `elif x > 3: print("B")` / `else: print("C")`
- [x] A
- B
- A and B
- C
> Only the first matching branch runs. `x > 5` is already `True`, so `elif` is never checked.
:::

:::check
? Which expressions evaluate to `True`? Select all that apply.
- [x] True or False
- True and False
- [x] not (3 > 4)
- "5" == 5
> `or` needs one `True`; `not` flips `False` to `True`. A string is never equal to an int.
:::

:::check
? What is the difference between `=` and `==`?
- They are interchangeable
- [x] `=` assigns a value, `==` compares two values
- `==` assigns, `=` compares
- `==` only works for numbers
> `x = 5` stores 5 under the name x. `x == 5` asks whether x currently equals 5.
:::
