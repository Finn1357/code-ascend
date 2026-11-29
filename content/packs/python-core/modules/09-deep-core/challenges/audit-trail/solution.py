from functools import wraps


def _describe(name, args, kwargs):
    parts = [repr(a) for a in args] + [f"{key}={value!r}" for key, value in sorted(kwargs.items())]
    return f"{name}({', '.join(parts)})"


def audited(log):
    """Decorator factory: log every call of the decorated function — see the briefing."""
    def decorate(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            call = _describe(func.__name__, args, kwargs)
            try:
                result = func(*args, **kwargs)
            except Exception as error:
                log.append(f"{call} !! {type(error).__name__}")
                raise
            log.append(f"{call} -> {result!r}")
            return result
        return wrapper
    return decorate


def memoize(func):
    """Decorator: compute each result once per argument tuple, then reuse it."""
    cache = {}

    @wraps(func)
    def wrapper(*args):
        if args not in cache:
            cache[args] = func(*args)
        return cache[args]

    return wrapper
