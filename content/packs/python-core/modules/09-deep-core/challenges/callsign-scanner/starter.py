# CALLSIGN SCANNER — pull structure out of free-form radio traffic.
import re


def find_callsigns(text):
    """Every callsign like "NX-204" (two capitals, a dash, three digits), each once, in order."""
    pass


def parse_coordinates(text):
    """(x, y) as integers from "x:12 y:-4", or None."""
    pass


def redact_codes(text):
    """Replace the first four digits of every access code: "AC-1234-5678" -> "AC-****-5678"."""
    pass
