---
id: functions
title: Functions
skills: [py.functions]
minutes: 10
summary: Package logic into reusable functions with parameters, defaults and return values.
---

A **function** is a named, reusable piece of logic. You define it once with `def` and call it as often as you like.

```python run
def greet(name):
    return f"Hello, {name}"

message = greet("Nova")
print(message)
print(greet("Kai"))
```

```output
Hello, Nova
Hello, Kai
```

`name` is a **parameter** — a placeholder. `"Nova"` is the **argument** you pass in when calling. `return` hands a value back to the caller.

## return is not print

This is the most important distinction in this lesson:

```python run
def add_print(a, b):
    print(a + b)

def add_return(a, b):
    return a + b

result_a = add_print(2, 3)
result_b = add_return(2, 3)
print(result_a)
print(result_b)
```

```output
5
None
5
```

`add_print` shows a value but gives nothing back, so `result_a` is `None` — Python's value for *nothing*. Functions that **return** results can be combined, tested and reused. Tests in CODE//ASCEND almost always check what your function returns.

## Default and keyword arguments

Parameters can have default values. Callers may also pass arguments by name, in any order.

```python run
def scan(target, depth=1):
    return f"scanning {target} at depth {depth}"

print(scan("vault"))
print(scan("vault", 3))
print(scan(depth=5, target="core"))
```

```output
scanning vault at depth 1
scanning vault at depth 3
scanning core at depth 5
```

## Local scope

Variables created inside a function exist only inside it. Changing a parameter does not change the caller's variable:

```python run
counter = 10

def bump(counter):
    counter = counter + 1
    return counter

print(bump(counter))
print(counter)
```

```output
11
10
```

:::tip
Write a short docstring as the first line of a function — `"""Return the greeting for name."""` — so the next person (or you, next week) knows what it promises.
:::

:::check
? What does a function return if it has no `return` statement?
- 0
- An empty string
- [x] None
- An error is raised
> Without `return`, a function returns `None` automatically.
:::

:::check
? Given `def scan(target, depth=1)`, which calls are valid? Select all that apply.
- [x] scan("vault")
- [x] scan(depth=2, target="vault")
- scan(depth=2)
- [x] scan("vault", 4)
> `target` has no default, so it must always be provided — by position or by name.
:::

:::check
? Why prefer `return` over `print` inside most functions?
- `print` is slower
- [x] The caller can use a returned value; a printed value is only shown on screen
- `return` also prints the value
- Functions cannot call `print`
> Returned values can be stored, combined and tested. Printing is for the final output of a program.
:::
