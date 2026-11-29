def parse_frame(line):
    """'PRIORITY|SENDER|PAYLOAD' -> dict, or None for a malformed line."""
    parts = line.strip().split("|")
    if len(parts) != 3:
        return None
    priority, sender, payload = parts
    if not priority.strip().isdigit():
        return None
    return {
        "priority": priority,
        "sender": sender.strip(),
        "payload": payload.strip(),
    }
