---
id: hello-operator
title: Hello, Operator
skills: [py.syntax]
minutes: 5
summary: Run your first Python code and learn how a program talks back.
---

Every program you will ever write does three things: it takes something **in**, it **does** something with it, and it puts something **out**. You start with the last part — output.

In Python, output is one function away: `print()`. Whatever you put between the parentheses appears on screen.

```python run
print("SYSTEM ONLINE")
print("Operator connected.")
```

```output
SYSTEM ONLINE
Operator connected.
```

Press **Run**. That output came from a real Python interpreter on your machine — not from a simulation.

## Text and numbers

Text goes in quotes. Numbers don't. Python can calculate before it prints:

```python run
print("Power level:", 9000)
print(6 * 8)
print("6 * 8")
```

```output
Power level: 9000
48
6 * 8
```

Look at the last two lines. Without quotes Python **evaluates** `6 * 8`; with quotes it is just text that gets printed exactly as written.

:::tip
`print()` accepts several values separated by commas and puts one space between them.
:::

## Comments

A `#` starts a comment. Python ignores everything after it on that line. Comments are notes for humans — including future you.

```python run
# This whole line is ignored
print("Comments are for humans")  # and so is this part
```

```output
Comments are for humans
```

## Code runs top to bottom

Python executes one line after another, in order. If a line has an error, the program stops there.

:::check
? What does `print(2 + 3)` display?
- 2 + 3
- [x] 5
- "5"
- Nothing — numbers need quotes
> Without quotes Python evaluates `2 + 3` first and prints the result: `5`.
:::

:::check
? What does `print("2 + 3")` display?
- [x] 2 + 3
- 5
- An error
> With quotes the value is a string, so Python prints the text exactly as written.
:::

:::nexus
First rule of the grid: when in doubt, print it out. Seeing values is the fastest way to understand what a program is really doing.
:::
