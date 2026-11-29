"""Prepared helpers — the night shift wrote these before the blackout. Read them; you may use them."""

CONTROL = {chr(code) for code in range(32)} - {"\t"}


def clean_line(line):
    """Remove control characters, turn tabs into spaces and collapse repeated spaces."""
    text = "".join(ch for ch in line if ch not in CONTROL).replace("\t", " ")
    return " ".join(text.split())


def is_noise(line):
    """Blank lines and comments (# ...) carry no events and are not errors."""
    return line == "" or line.startswith("#")
