def readings(lines):
    for line in lines:
        if line.strip().isdigit():
            yield int(line)


def report(lines):
    values = list(readings(lines))
    if not values:
        return "0 readings"
    return f"{len(values)} readings · avg {sum(values) / len(values):.1f}"
