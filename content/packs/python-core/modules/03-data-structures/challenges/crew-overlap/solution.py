def shared(*rosters):
    """Names that appear in every roster, sorted."""
    if not rosters:
        return []
    common = set(rosters[0])
    for roster in rosters[1:]:
        common &= set(roster)
    return sorted(common)


def roster_change(old, new):
    """{"joined": [...], "left": [...], "stayed": n} — names sorted."""
    before, after = set(old), set(new)
    return {"joined": sorted(after - before), "left": sorted(before - after), "stayed": len(before & after)}


def unique_in_order(names):
    """Each name once, in the order of its first appearance."""
    seen = set()
    result = []
    for name in names:
        if name not in seen:
            seen.add(name)
            result.append(name)
    return result
