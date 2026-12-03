# MISSION: CREW CSV
# Read and write the crew roster as CSV text. Header: name,deck,rank
import csv
import io


def parse_roster(text):
    """Rows as dicts {"name": str, "deck": int, "rank": int}; names without surrounding spaces."""
    rows = []
    for row in csv.DictReader(io.StringIO(text)):
        rows.append({"name": row["name"].strip(), "deck": int(row["deck"]), "rank": int(row["rank"])})
    return rows


def to_csv(rows):
    """CSV text with the header name,deck,rank and "\\n" line endings."""
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=["name", "deck", "rank"], lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return out.getvalue()


def highest_rank(text):
    """The name with the highest rank in the CSV text (the first one wins a tie), or None."""
    best = None
    for row in parse_roster(text):
        if best is None or row["rank"] > best["rank"]:
            best = row
    return best["name"] if best else None
