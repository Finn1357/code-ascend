---
id: reading-tracebacks
title: Reading Tracebacks
skills: [core.debugging]
minutes: 8
summary: Turn red error text into a precise location and a testable hypothesis.
---

When Python hits an error it stops and prints a **traceback** — a report of where it was and what went wrong. Beginners see red text; developers see a map.

```text
Traceback (most recent call last):
  File "station.py", line 9, in <module>
    print(report(readings))
  File "station.py", line 5, in report
    return "Peak: " + peak
TypeError: can only concatenate str (not "int") to str
```

Read it **from the bottom up**:

1. **Last line** — the error type and message: `TypeError`, can't join `str` and `int`.
2. **The frame above it** — the exact file, line and code: line 5 in `report`.
3. **Further up** — how the program got there: line 9 called `report`.

## Error types you will meet daily

- `SyntaxError` / `IndentationError` — Python could not even read the code. Look at the marked line *and the one above it*.
- `NameError` — a name is not defined. Typo? Defined later? Defined inside another function?
- `TypeError` — an operation got the wrong kind of value (`"a" + 1`, calling `None`).
- `ValueError` — right type, wrong value (`int("x7")`).
- `IndexError` / `KeyError` — position or key does not exist.
- `ZeroDivisionError` — exactly what it says.

## A debugging loop that works

1. **Reproduce** — find the smallest input that triggers the problem.
2. **Read** — traceback or failing test: what was expected, what happened?
3. **Hypothesise** — "I think `total` is never reset."
4. **Check** — print the values you are unsure about.
5. **Fix the cause**, then run *all* tests again.

```python run
def average(values):
    total = 0
    for v in values:
        total += v
    print("debug: total =", total, "count =", len(values))
    return total / len(values)

print(average([4, 8, 6]))
```

```output
debug: total = 18 count = 3
6.0
```

Temporary `print` lines like this are the fastest way to test a hypothesis. Remove them when you are done.

:::tip
In CODE//ASCEND, errors from your tests are underlined in the editor at the exact line. The test result also shows the traceback filtered to *your* code.
:::

:::nexus
A failing test is not a verdict, it's a lead. Expected versus actual tells you more than any guess.
:::

:::check
? Where in a traceback do you find the error type and message?
- The first line
- [x] The last line
- In the middle
- It is not shown
> The last line names the exception and its message. The lines above show where it happened.
:::

:::check
? `int("x7")` raises which error?
- TypeError
- NameError
- [x] ValueError
- SyntaxError
> The argument has the right type (a string) but a value that cannot be converted.
:::

:::check
? A test fails with "expected 10, got 9". What is the best next step?
- Change the test to expect 9
- [x] Find the smallest input that reproduces it and check where the missing 1 comes from
- Rewrite the whole function
- Add more hints
> Reproduce and narrow down first. Changing the test hides the bug instead of fixing it.
:::
