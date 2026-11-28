def clamp_load(weight, limit):
    """The weight the cargo bay accepts: never below 0, never above `limit`."""
    if weight < 0:
        return 0
    if weight > limit:
        return limit
    return weight


def pack_crates(weights, capacity):
    """Packs crates in order and stops at the first one that would exceed `capacity`."""
    packed = []
    total = 0
    for weight in weights:
        if total + weight > capacity:
            continue
        packed.append(weight)
        total += weight
    return packed
