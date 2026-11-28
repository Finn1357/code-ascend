---
id: loops
title: Loops
skills: [py.loops]
minutes: 10
summary: Repeat work with for and while, count with range() and stop on purpose.
---

A `for` loop runs its block once for every element of a sequence — a list, a string, a range of numbers.

```python run
for code in ["alpha", "beta", "gamma"]:
    print("Scanning", code)
```

```output
Scanning alpha
Scanning beta
Scanning gamma
```

Strings are sequences too, so `for letter in "GRID":` visits `G`, `R`, `I`, `D`.

## Counting with range()

`range(stop)` counts from 0 up to — but **not including** — `stop`. `range(start, stop, step)` gives you full control.

```python run
for i in range(3):
    print(i)
print("---")
for i in range(2, 10, 3):
    print(i)
print("---")
for i in range(3, 0, -1):
    print(i)
```

```output
0
1
2
---
2
5
8
---
3
2
1
```

:::warning
The stop value is never included. Forgetting that is the most common bug in programming — it even has a name: the **off-by-one error**.
:::

## Accumulating results

A classic pattern: start with an empty result and grow it inside the loop. `total += n` is shorthand for `total = total + n`.

```python run
total = 0
for n in range(1, 5):
    total += n
print(total)

label = ""
for letter in "abc":
    label += letter.upper()
print(label)
```

```output
10
ABC
```

## while loops

A `while` loop repeats *as long as* its condition is `True`. Something inside the loop must eventually make it `False`.

```python run
fuel = 3
while fuel > 0:
    print("Thrust! fuel =", fuel)
    fuel -= 1
print("Engines off")
```

```output
Thrust! fuel = 3
Thrust! fuel = 2
Thrust! fuel = 1
Engines off
```

## break and continue

`break` leaves a loop immediately. `continue` skips the rest of the current round and jumps to the next one.

```python run
for n in range(10):
    if n == 3:
        break
    print(n)
print("---")
for n in range(5):
    if n % 2 == 0:
        continue
    print(n)
```

```output
0
1
2
---
1
3
```

:::nexus
If a run stops with a timeout, you probably built an infinite loop. Check what changes the loop condition — and whether it actually changes.
:::

:::check
? What is the last value printed by `for i in range(5): print(i)`?
- 5
- [x] 4
- 0
- 6
> `range(5)` produces 0, 1, 2, 3, 4 — the stop value 5 is excluded.
:::

:::check
? Which numbers does `range(1, 10, 4)` produce?
- 1, 4, 8
- [x] 1, 5, 9
- 1, 5, 9, 13
- 4, 8
> Start at 1 and add 4 until you reach 10 (excluded): 1, 5, 9.
:::

:::check
? Why does `x = 3` followed by `while x > 0: print(x)` never stop?
- `print` cannot be used in loops
- [x] Nothing inside the loop changes `x`, so the condition stays `True`
- `while` loops always need `break`
- 3 is too large
> The loop condition is checked again after every run, but `x` is always 3. Add `x -= 1` inside the loop.
:::
