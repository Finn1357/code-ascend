"""Graph helpers for the relay network. Prepared — use them, do not change them."""


def neighbours(links):
    """{relay: set of directly linked relays} for a list of (a, b) pairs — links work both ways."""
    graph = {}
    for a, b in links:
        graph.setdefault(a, set()).add(b)
        graph.setdefault(b, set()).add(a)
    return graph


def reachable(graph, start):
    """Every relay reachable from start, start included."""
    seen = {start}
    queue = [start]
    while queue:
        current = queue.pop(0)
        for nxt in sorted(graph.get(current, ())):
            if nxt not in seen:
                seen.add(nxt)
                queue.append(nxt)
    return seen
