# SYSTEM RECOVERY — the restart planner lost three pieces of code. Fill in every "...".


def backoff(attempt, base=2, cap=60):
    """Seconds to wait before restart attempt number `attempt` (1, 2, 3, ...):
    base ** (attempt - 1), but never more than cap."""
    ...


def restart_order(needs):
    """Start order. `needs` maps every service to the services that must run before it.
    Among the services that are ready, the alphabetically first starts next.
    Raises ValueError when the services wait for each other in a cycle."""
    started = []
    waiting = set(needs)
    while waiting:
        ready = ...  # the waiting services whose needs have all started, sorted
        if not ready:
            ...  # nothing can start: raise ValueError
        started.append(ready[0])
        waiting.remove(ready[0])
    return started


def recovery_plan(needs, failures):
    """One line per service in start order: "01 db       retry in 4s" or "02 web      start".
    `failures` counts earlier failed starts; a service that failed waits backoff(failures + 1)."""
    lines = []
    for step, service in enumerate(restart_order(needs), start=1):
        attempts = failures.get(service, 0)
        wait = ...  # "retry in <seconds>s" after failures, "start" otherwise
        lines.append(f"{step:02d} {service:<8} {wait}")
    return lines
