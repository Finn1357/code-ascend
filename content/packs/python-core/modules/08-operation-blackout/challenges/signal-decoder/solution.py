def decode(raw):
    """"RELAY-07 | 87.5% | CH-03" for a valid reading, None for anything else."""
    parts = [part.strip() for part in raw.split(":")]
    if len(parts) != 3:
        return None
    relay, strength, channel = parts
    name, sep, number = relay.rpartition("-")
    try:
        number = int(number)
        strength = float(strength)
        channel = int(channel)
    except ValueError:
        return None
    if not sep or not name or not 0 <= strength <= 100 or not 1 <= channel <= 99:
        return None
    return f"{name.upper()}-{number:02d} | {strength:.1f}% | CH-{channel:02d}"


def decode_all(raws):
    """{"decoded": [...], "rejected": n} — valid readings in input order, invalid ones counted."""
    decoded = []
    rejected = 0
    for raw in raws:
        text = decode(raw)
        if text is None:
            rejected += 1
        else:
            decoded.append(text)
    return {"decoded": decoded, "rejected": rejected}
