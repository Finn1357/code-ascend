"""Link records from the relay map: "RELAY-1 <-> RELAY-4". Prepared — use it, do not change it."""


def parse_link(line):
    """("RELAY-1", "RELAY-4") for a valid link line, None otherwise."""
    left, sep, right = line.partition("<->")
    left, right = left.strip().upper(), right.strip().upper()
    if not sep or not left or not right or left == right:
        return None
    return (left, right)
