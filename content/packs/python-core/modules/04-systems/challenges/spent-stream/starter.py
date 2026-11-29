# SPENT STREAM — the sensor report says the average is 0 — and sometimes it divides by zero.


def readings(lines):
    for line in lines:
        if line.strip().isdigit():
            return int(line)


def report(lines):
    values = readings(lines)
    total = sum(values)
    count = len(list(values))
    return f"{count} readings · avg {total / count:.1f}"
