# MISSION: CREW CSV
# Read and write the crew roster as CSV text. Header: name,deck,rank


def parse_roster(text):
    """Rows as dicts {"name": str, "deck": int, "rank": int}; names without surrounding spaces."""
    return []


def to_csv(rows):
    """CSV text with the header name,deck,rank and "\\n" line endings."""
    return ""


def highest_rank(text):
    """The name with the highest rank in the CSV text (the first one wins a tie), or None."""
    return None
