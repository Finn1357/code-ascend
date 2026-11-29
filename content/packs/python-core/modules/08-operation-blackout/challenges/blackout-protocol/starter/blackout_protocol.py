# THE BLACKOUT PROTOCOL — turn the corrupted night log into a report the morning shift can trust.
# cleaning.py (next to this file) is ready: clean_line() and is_noise().
# The functions below are your architecture; the implementation is yours. Work milestone by milestone.

from cleaning import clean_line, is_noise

LEVEL_MAX = 5


def clock(minute):
    """192 -> "03:12" (ready to use)."""
    return f"{minute // 60:02d}:{minute % 60:02d}"


def parse_entry(line):
    """Milestone 1 — one cleaned line "03:12 RELAY-7 E3 voltage drop" ->
    {"minute": 192, "relay": "RELAY-7", "level": 3, "message": "voltage drop"}, or None."""
    raise NotImplementedError("milestone 1: parse_entry")


def load(text):
    """Milestone 2 — the whole log -> {"entries": [...], "rejected": [line numbers], "duplicates": n}."""
    raise NotImplementedError("milestone 2: load")


def analyze(entries):
    """Milestone 3 — {"relays": {relay: {"events": n, "worst": level}}, "first_critical": entry or None}."""
    raise NotImplementedError("milestone 3: analyze")


def report(text):
    """Milestone 4 — the protocol as text (see the briefing for the exact layout)."""
    raise NotImplementedError("milestone 4: report")
