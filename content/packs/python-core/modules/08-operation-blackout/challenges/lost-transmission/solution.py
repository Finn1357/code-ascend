def parse_message(line):
    """Turn one message into {"time": ..., "relay": ..., "fields": {...}} — or None if it is not a message."""
    parts = [part.strip() for part in line.split("|")]
    if len(parts) != 3 or not parts[0] or not parts[1]:
        return None
    time, relay, payload = parts
    fields = {}
    for entry in payload.split(";"):
        key, sep, value = entry.partition("=")
        if sep and key.strip():
            fields[key.strip().lower()] = value.strip()
    return {"time": time, "relay": relay.upper(), "fields": fields}


def down_relays(lines):
    """The relays that reported status DOWN, sorted, each once."""
    down = set()
    for line in lines:
        message = parse_message(line)
        if message and message["fields"].get("status", "").upper() == "DOWN":
            down.add(message["relay"])
    return sorted(down)
