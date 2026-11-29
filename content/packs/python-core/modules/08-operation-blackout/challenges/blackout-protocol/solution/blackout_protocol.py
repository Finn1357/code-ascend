from cleaning import clean_line, is_noise

LEVEL_MAX = 5


def clock(minute):
    """192 -> "03:12" (ready to use)."""
    return f"{minute // 60:02d}:{minute % 60:02d}"


def parse_entry(line):
    """Milestone 1 — one cleaned line "03:12 RELAY-7 E3 voltage drop" ->
    {"minute": 192, "relay": "RELAY-7", "level": 3, "message": "voltage drop"}, or None."""
    parts = line.split(" ", 3)
    if len(parts) != 4:
        return None
    time, relay, level, message = parts
    hours, sep, minutes = time.partition(":")
    if not (sep and len(hours) == 2 and len(minutes) == 2 and hours.isdigit() and minutes.isdigit()):
        return None
    if int(hours) > 23 or int(minutes) > 59:
        return None
    name, dash, number = relay.partition("-")
    if name != "RELAY" or not dash or not number.isdigit():
        return None
    if len(level) != 2 or level[0] != "E" or not level[1].isdigit() or int(level[1]) > LEVEL_MAX:
        return None
    return {"minute": int(hours) * 60 + int(minutes), "relay": relay, "level": int(level[1]), "message": message}


def load(text):
    """Milestone 2 — the whole log -> {"entries": [...], "rejected": [line numbers], "duplicates": n}."""
    entries = []
    rejected = []
    seen = set()
    duplicates = 0
    for number, raw in enumerate(text.split("\n"), start=1):
        line = clean_line(raw)
        if is_noise(line):
            continue
        entry = parse_entry(line)
        if entry is None:
            rejected.append(number)
            continue
        key = (entry["minute"], entry["relay"], entry["level"], entry["message"])
        if key in seen:
            duplicates += 1
            continue
        seen.add(key)
        entries.append(entry)
    return {"entries": entries, "rejected": rejected, "duplicates": duplicates}


def analyze(entries):
    """Milestone 3 — {"relays": {relay: {"events": n, "worst": level}}, "first_critical": entry or None}."""
    relays = {}
    for entry in entries:
        stats = relays.setdefault(entry["relay"], {"events": 0, "worst": 0})
        stats["events"] += 1
        stats["worst"] = max(stats["worst"], entry["level"])
    critical = [entry for entry in entries if entry["level"] >= 4]
    first = min(critical, key=lambda entry: entry["minute"]) if critical else None
    return {"relays": relays, "first_critical": first}


def report(text):
    """Milestone 4 — the protocol as text (see the briefing for the exact layout)."""
    data = load(text)
    summary = analyze(data["entries"])
    lines = [f"BLACKOUT PROTOCOL // {len(data['entries'])} events · {len(data['rejected'])} rejected · {data['duplicates']} duplicates"]
    for relay, stats in sorted(summary["relays"].items(), key=lambda item: (-item[1]["worst"], item[0])):
        lines.append(f"{relay:<9}{stats['events']:>3} events  worst E{stats['worst']}")
    first = summary["first_critical"]
    lines.append(f"FIRST CRITICAL {clock(first['minute'])} {first['relay']}: {first['message']}" if first else "FIRST CRITICAL none")
    return "\n".join(lines)
