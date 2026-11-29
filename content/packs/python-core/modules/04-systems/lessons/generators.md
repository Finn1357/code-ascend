---
id: generators
title: Iterators & Generators
skills: [py.generators, py.comprehensions]
minutes: 14
summary: Produce values one at a time with yield — lazy pipelines that handle endless streams and huge files without holding everything in memory.
---

A list holds all of its values at once. That is fine for a hundred readings and a problem for a sensor stream that never ends, or a log with ten million lines. A **generator** produces its values **one at a time, when they are asked for** — so a pipeline can process an endless stream with almost no memory.

## yield

```python run
def countdown(start):
    print("countdown starts")
    while start > 0:
        yield start
        start -= 1
    print("countdown done")

timer = countdown(3)
print("created", type(timer).__name__)
for n in timer:
    print(n)
```

```output
created generator
countdown starts
3
2
1
countdown done
```

Calling `countdown(3)` runs **nothing** yet — it returns a generator object. Each time the `for` loop asks for the next value, the function runs until the next `yield`, hands out the value and **pauses** there, with all its local variables intact.

:::breakdown
```python
def readings(lines):
    for line in lines:
        if line.strip().isdigit():
            yield int(line)
```
- `def readings(lines):` — an ordinary `def` …
- `yield int(line)` — … but `yield` makes it a **generator function**: it returns values one by one instead of all at once.
- `for line in lines:` — the loop advances only as far as the caller asks; a stream of a billion lines is no problem.
- `if line.strip().isdigit():` — junk lines are skipped inside the pipeline; the caller only ever sees clean values.
:::

## Lazy pipelines

Generators chain: each stage pulls from the one before it. **Generator expressions** — like list comprehensions, but with parentheses — make a stage in one line.

```python run
def readings(lines):
    for line in lines:
        if line.strip().isdigit():
            yield int(line)

raw = ["12", "x", " 40 ", "7", "noise", "95"]
values = readings(raw)
alarms = (v for v in values if v > 30)
print(next(alarms))
print(list(alarms))
print(list(alarms))
```

```output
40
[95]
[]
```

`next()` takes one value. `list()` takes everything that is **left**. And a generator, once used up, stays empty — the last line prints `[]`.

## Endless streams

Because nothing is computed in advance, a generator can be infinite — the consumer decides when to stop:

```python run
from itertools import count, islice

def ids(prefix):
    for n in count(1):
        yield f"{prefix}-{n:03d}"

print(list(islice(ids("TICKET"), 3)))
print(sum(x * x for x in range(1, 1001)))
```

```output
['TICKET-001', 'TICKET-002', 'TICKET-003']
333833500
```

`sum(x * x for x in range(1, 1001))` never builds a list of a thousand squares — the values flow straight into `sum`.

:::try
Press **Experiment** on the pipeline block and print `next(alarms)` a third time after the lists. What happens when a generator has nothing left?
:::

## Common mistakes

:::mistake
**Using a generator twice.** `total = sum(values)` followed by `count = len(list(values))` gives `0` for the count: the first pass used the generator up. If you need the values twice, make a list once (`values = list(values)`) — or create a new generator.
:::

:::mistake
**Expecting the function to run.** `readings(raw)` alone does nothing — not even the first line of the function runs. Something has to iterate: a `for` loop, `list()`, `next()`, `sum()`.
:::

:::mistake
**`list()` on an endless generator.** `list(ids("TICKET"))` never finishes — it tries to collect infinitely many values. Take a slice with `itertools.islice` or stop the loop yourself.
:::

:::check
? `gen = (n * 2 for n in [1, 2, 3])`, then `list(gen)` and `list(gen)` again. What does the second call return?
- `[2, 4, 6]`
- [x] `[]`
- an error
- `[2, 4, 6, 2, 4, 6]`
> A generator can be consumed only once. The first `list()` took every value.
:::

:::check
? When does the code inside a generator function start to run?
- when the function is defined
- when it is called
- [x] when the first value is requested
- when the generator is garbage-collected
> Calling a generator function only creates the generator. The body runs up to the first `yield` when the first value is requested.
:::
