from links import parse_link
from relays import neighbours, reachable


def reconstruct(lines, hub):
    """{"online": [...], "offline": [...], "links": n, "ignored": n} for the link log, seen from the hub."""
    links = [link for link in map(parse_link, lines) if link]
    graph = neighbours(links)
    online = reachable(graph, hub.upper())
    offline = set(graph) - online
    return {"online": sorted(online), "offline": sorted(offline), "links": len(links), "ignored": len(lines) - len(links)}
