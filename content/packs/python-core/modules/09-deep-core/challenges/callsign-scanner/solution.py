import re

CALLSIGN = re.compile(r"\b[A-Z]{2}-\d{3}\b")
COORDINATES = re.compile(r"\s*x:\s*(-?\d+)\s+y:\s*(-?\d+)\s*")
ACCESS_CODE = re.compile(r"\bAC-\d{4}-(\d{4})\b")


def find_callsigns(text):
    """Every callsign like "NX-204" (two capitals, a dash, three digits), each once, in order."""
    found = []
    for callsign in CALLSIGN.findall(text):
        if callsign not in found:
            found.append(callsign)
    return found


def parse_coordinates(text):
    """(x, y) as integers from "x:12 y:-4", or None."""
    match = COORDINATES.fullmatch(text)
    if not match:
        return None
    return int(match.group(1)), int(match.group(2))


def redact_codes(text):
    """Replace the first four digits of every access code: "AC-1234-5678" -> "AC-****-5678"."""
    return ACCESS_CODE.sub(r"AC-****-\1", text)
