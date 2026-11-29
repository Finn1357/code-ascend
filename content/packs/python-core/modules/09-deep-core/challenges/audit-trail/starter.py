# AUDIT TRAIL — every call to the vault functions must leave a trace.
from functools import wraps


def audited(log):
    """Decorator factory: log every call of the decorated function — see the briefing."""
    pass


def memoize(func):
    """Decorator: compute each result once per argument tuple, then reuse it."""
    pass
