---
id: decorators
title: Decorators
skills: [py.decorators, py.parameters]
minutes: 15
summary: Functions that wrap functions — logging, retrying, caching — with @ syntax, functools.wraps and decorators that take arguments.
---

Logging every call, retrying a flaky connection, caching a slow calculation: these jobs are the same for many functions, and none of them is the function's actual job. A **decorator** wraps a function in extra behaviour without touching its code. `@name` above a `def` applies it.

## Functions are values

```python run
def shout(func):
    def wrapper(*args, **kwargs):
        return func(*args, **kwargs).upper()
    return wrapper


@shout
def greet(name):
    return f"hello, {name}"


print(greet("operator"))
print(greet.__name__)
```

```output
HELLO, OPERATOR
wrapper
```

`@shout` above `def greet` means exactly `greet = shout(greet)`: the decorator receives the function and returns a **replacement** — here `wrapper`, which calls the original and changes its result. `*args, **kwargs` pass any arguments through unchanged.

The second line shows a problem: the decorated function now *calls itself* `wrapper`. Its name and docstring are lost — bad for logs, error messages and help texts.

## functools.wraps

```python run
from functools import wraps


def logged(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        result = func(*args, **kwargs)
        print(f"{func.__name__}{args} -> {result!r}")
        return result
    return wrapper


@logged
def dock_fee(tonnes, rate=12):
    return tonnes * rate


dock_fee(3)
dock_fee(2, rate=20)
print(dock_fee.__name__)
```

```output
dock_fee(3,) -> 36
dock_fee(2,) -> 40
dock_fee
```

`@wraps(func)` copies the name, the docstring and other metadata of the original onto the wrapper. Use it in every decorator.

## Decorators with arguments

`@retry(times=3)` is a function call that **returns** the decorator — so there is one more level:

:::breakdown
```python
def retry(times):
    def decorate(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
```
- `def retry(times):` — the outer function receives the decorator's **arguments** and returns `decorate`.
- `def decorate(func):` — the actual decorator: receives the function, returns `wrapper`.
- `@wraps(func)` — keeps the original's name and docstring.
- `def wrapper(*args, **kwargs):` — runs on every call; it can see `times` and `func` through closures.
:::

```python run
from functools import wraps


def retry(times):
    def decorate(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except ConnectionError as error:
                    print(f"attempt {attempt} failed: {error}")
            raise ConnectionError(f"gave up after {times} attempts")
        return wrapper
    return decorate


calls = {"n": 0}


@retry(times=3)
def uplink():
    calls["n"] += 1
    if calls["n"] < 3:
        raise ConnectionError("no carrier")
    return "linked"


print(uplink())
```

```output
attempt 1 failed: no carrier
attempt 2 failed: no carrier
linked
```

## Ready-made decorators

The standard library ships useful ones — `functools.lru_cache` remembers results, `dataclasses.dataclass` and `property` are decorators too:

```python run
from functools import lru_cache


@lru_cache(maxsize=None)
def routes(n):
    return 1 if n < 2 else routes(n - 1) + routes(n - 2)


print(routes(80))
print(routes.cache_info().hits > 0)
```

```output
37889062373143906
True
```

Without the cache, `routes(80)` would make trillions of calls. With it, each value is computed once.

## Common mistakes

:::mistake
**Forgetting `return wrapper`.** A decorator without `return` returns `None`, so after `@shout` the name `greet` is `None` — and the first call fails with `TypeError: 'NoneType' object is not callable`.
:::

:::mistake
**Forgetting to return the result.** `wrapper` that calls `func(*args, **kwargs)` without `return` turns every decorated function into one that returns `None`.
:::

:::mistake
**`@retry` instead of `@retry(3)`.** A decorator that takes arguments must be called. `@retry` passes the function as `times`, and the result is a confusing error at the first call.
:::

:::check
? `@shout` above `def greet(): ...` is the same as …
- `greet = shout`
- [x] `greet = shout(greet)`
- `shout = greet(shout)`
- `greet = shout()`
> The decorator receives the function and its return value replaces the name.
:::

:::check
? Why use `@wraps(func)` inside a decorator?
- it makes the wrapper faster
- [x] it keeps the original function's name and docstring
- it is required for `*args`
- it caches the results
> Without it, every decorated function reports itself as `wrapper`.
:::
