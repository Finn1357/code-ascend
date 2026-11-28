def count_items(items):
    counts = {}
    for item in items:
        counts[item] = counts.get(item, 0) + 1
    return counts


def most_common(items):
    counts = count_items(items)
    best = None
    for item in sorted(counts):
        if best is None or counts[item] > counts[best]:
            best = item
    return best


if __name__ == "__main__":
    haul = ["chip", "cable", "chip", "drone"]
    print(count_items(haul))
    print(most_common(haul))
