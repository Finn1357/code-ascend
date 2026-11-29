---
id: context-managers
title: Context Managers & with
skills: [py.context-managers, py.exceptions]
minutes: 14
summary: Set up and clean up reliably — files, locks, temporary state — with the with statement, your own __enter__/__exit__ and @contextmanager.
---

Some resources must be **released** after use: a file must be closed, a lock unlocked, a temporary setting restored. Forgetting it — or skipping it because an error happened halfway — causes leaks that are hard to find. The `with` statement guarantees the clean-up, **even when the block raises**.

## Files with with

```python run
import os
import tempfile

with tempfile.TemporaryDirectory() as folder:
    path = os.path.join(folder, "relay.log")
    with open(path, "w", encoding="utf-8") as file:
        file.write("relay up\n")
        file.write("relay down\n")
    with open(path, encoding="utf-8") as file:
        for line in file:
            print(line.rstrip())
    print("closed:", file.closed)
print("folder still there:", os.path.exists(folder))
```

```output
relay up
relay down
closed: True
folder still there: False
```

:::breakdown
```python
with open(path, "w", encoding="utf-8") as file:
```
- `with` — run the block inside a **context**: set up now, clean up afterwards, no matter how the block ends.
- `open(path,` — opens the file and returns a file object, which is also a context manager.
- `"w"` — the mode: write (and create or empty the file). `"r"` reads, `"a"` appends.
- `encoding="utf-8"` — always name the encoding; the default depends on the operating system.
- `as file:` — the name for the object inside the block. After the block the file is closed.
:::

The temporary directory is a context manager too: it deletes itself — files and all — when its block ends.

## Your own context manager

Any object with `__enter__` and `__exit__` works with `with`. `__exit__` receives the exception (if there was one):

```python run
class Airlock:
    def __init__(self, name):
        self.name = name

    def __enter__(self):
        print(f"{self.name}: sealed")
        return self

    def __exit__(self, exc_type, exc, tb):
        print(f"{self.name}: opened" + (f" after {exc_type.__name__}" if exc_type else ""))
        return False


with Airlock("A1"):
    print("working")
try:
    with Airlock("A2"):
        raise RuntimeError("pressure drop")
except RuntimeError as error:
    print("handled:", error)
```

```output
A1: sealed
working
A1: opened
A2: sealed
A2: opened after RuntimeError
handled: pressure drop
```

Returning `False` (or nothing) from `__exit__` lets the exception continue; returning `True` would **swallow** it.

## @contextmanager: a generator does the work

For simple cases, `contextlib.contextmanager` turns a generator into a context manager. Everything before `yield` is the set-up, everything after it the clean-up:

```python run
from contextlib import contextmanager


@contextmanager
def section(name, log):
    log.append(f"> {name}")
    try:
        yield log
    finally:
        log.append(f"< {name}")


log = []
with section("boot", log):
    with section("checks", log):
        log.append("all green")
print(log)
```

```output
['> boot', '> checks', 'all green', '< checks', '< boot']
```

The `try/finally` around the `yield` is what makes the clean-up run when the block raises.

## Common mistakes

:::mistake
**No `try/finally` around `yield`.** In a `@contextmanager` without it, an exception in the `with` block skips everything after `yield` — the file stays open, the lock stays locked. The clean-up belongs in `finally`.
:::

:::mistake
**Returning `True` from `__exit__` by accident.** `return True` (or any truthy value) tells Python the exception was handled — every error inside the block silently disappears. Return `True` only for the exceptions you really want to suppress, and only after checking `exc_type`.
:::

:::mistake
**Using a file after its block.** `with open(p) as f: ...` followed by `f.read()` raises `ValueError: I/O operation on closed file`. Read what you need inside the block, or keep the data in a variable.
:::

:::check
? A `with` block raises an exception. Does the context manager still clean up?
- only if the exception is caught inside the block
- [x] yes — `__exit__` (or the `finally` after `yield`) always runs
- no, the program stops immediately
- only for files
> Guaranteed clean-up on every exit path is the whole point of `with`.
:::

:::check
? What does returning `True` from `__exit__` do?
- re-raises the exception
- [x] suppresses the exception, so the code after the `with` continues normally
- closes the file twice
- nothing — the return value is ignored
> A truthy return value from `__exit__` marks the exception as handled.
:::
