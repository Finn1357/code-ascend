---
id: clean-code
title: Clean Code
skills: [core.clean-code]
minutes: 10
summary: Make code easy to read and change — without changing what it does.
---

Code is read far more often than it is written. **Refactoring** means improving the structure of code *without changing its behaviour* — and tests are what make that safe.

## Names carry meaning

```python run
def f(a, b):
    return a * b * 0.19

def sales_tax(price, quantity):
    TAX_RATE = 0.19
    return price * quantity * TAX_RATE

print(f(10, 3) == sales_tax(10, 3))
```

```output
True
```

Same behaviour, very different readability. The "magic number" `0.19` became a named constant.

## Flatten with early returns

Deep nesting forces the reader to keep many conditions in their head at once.

```python run
def label_nested(level):
    if level >= 0:
        if level > 9:
            return "elite"
        else:
            return "regular"
    else:
        return "invalid"

def label_flat(level):
    if level < 0:
        return "invalid"
    if level > 9:
        return "elite"
    return "regular"

print([label_nested(n) for n in (-1, 5, 12)])
print([label_flat(n) for n in (-1, 5, 12)])
```

```output
['invalid', 'regular', 'elite']
['invalid', 'regular', 'elite']
```

Handle special cases first, then the main path stays at the left margin.

## Don't repeat yourself

If two blocks differ only in one value, extract a function that takes that value as a parameter. Duplicated logic means duplicated bugs: fix one copy and the other stays broken.

## Small functions, one job

A function should do one thing you can describe in a short sentence. If you need "and" to describe it, consider splitting it.

:::tip
Refactor in small steps and run the tests after each one. Green tests are your proof that behaviour did not change.
:::

:::check
? What is refactoring?
- Adding new features
- [x] Improving code structure without changing its behaviour
- Making code run faster at any cost
- Rewriting code in another language
> Behaviour stays the same; readability and maintainability improve.
:::

:::check
? Which change reduces nesting?
- Adding more `else` branches
- [x] Returning early for special cases
- Wrapping the code in another `if`
- Using shorter variable names
> Early returns remove the need for deeply nested `else` blocks.
:::
