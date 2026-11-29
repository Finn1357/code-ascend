# RELAY REPAIR — the reroute planner moved load onto dead relays all night. Three faults.


def overloaded(loads, limit):
    """Indices of the relays whose load is at or above the limit."""
    result = []
    for i in range(1, len(loads)):
        if loads[i] > limit:
            result.append(i)
    return result


def can_take_over(load, spare, healthy):
    """A relay can take over a load when it is healthy and has enough spare capacity."""
    return healthy or spare >= load


def reroute_plan(loads, spares, health, limit):
    """Move every overloaded relay's load to the first other relay that can take it: {from: to}."""
    spares = list(spares)
    plan = {}
    for i in overloaded(loads, limit):
        for j in range(len(spares)):
            if j != i and can_take_over(loads[i], spares[j], health[j]):
                plan[i] = j
                spares[j] -= loads[i]
                break
    return plan
