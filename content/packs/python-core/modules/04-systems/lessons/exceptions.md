---
id: exceptions
title: Exceptions
skills: [py.exceptions]
minutes: 10
summary: Catch the errors you expect, raise errors on purpose and never hide bugs.
---

Some errors are not bugs — they are situations you can predict: a user types letters where a number belongs, a file is missing, a sensor returns nothing. `try` / `except` lets you handle them.

```python run
def safe_divide(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        return None

print(safe_divide(10, 2))
print(safe_divide(1, 0))
```

```output
5.0
None
```

If the code in `try` raises the named exception, Python jumps to the matching `except` block instead of crashing.

## else and finally

```python run
for text in ["12", "x7", "40"]:
    try:
        number = int(text)
    except ValueError as error:
        print("rejected:", error)
    else:
        print("accepted:", number)
    finally:
        print("checked", text)
```

```output
accepted: 12
checked 12
rejected: invalid literal for int() with base 10: 'x7'
checked x7
accepted: 40
checked 40
```

- `except ValueError as error` gives you the exception object and its message.
- `else` runs only if **no** exception happened.
- `finally` runs **always** — perfect for cleanup.

## Raising exceptions yourself

Your own functions should refuse invalid input loudly instead of returning nonsense:

```python run
def set_speed(speed):
    if speed < 0:
        raise ValueError("speed cannot be negative")
    return f"speed set to {speed}"

print(set_speed(30))
try:
    set_speed(-5)
except ValueError as error:
    print("error:", error)
```

```output
speed set to 30
error: speed cannot be negative
```

:::warning
Never write a bare `except:`. It catches **everything** — including typos (`NameError`) and even Ctrl+C — and silently hides real bugs. Always name the exception you expect.
:::

:::check
? When does the `else` block of a `try` statement run?
- Always
- Only when an exception occurred
- [x] Only when no exception occurred in `try`
- Only after `finally`
> `else` is for code that should run only if the risky part succeeded.
:::

:::check
? Why is `except:` without an exception type dangerous?
- It is slower
- [x] It also swallows unexpected errors and hides bugs
- It only catches ValueError
- It is a syntax error
> A bare `except` catches every exception, so mistakes like typos disappear silently.
:::

:::check
? Which statement makes a function signal invalid input to its caller?
- return False
- print("invalid")
- [x] raise ValueError("invalid input")
- except ValueError
> `raise` stops the function and lets the caller decide how to handle the problem.
:::
