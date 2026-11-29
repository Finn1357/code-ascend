# LOST TRANSMISSION — the relays still send status messages, one per line:
#   03:12|RELAY-7|status=DOWN;load=97
# time | relay | key=value pairs separated by ";"


def parse_message(line):
    """Turn one message into {"time": ..., "relay": ..., "fields": {...}} — or None if it is not a message."""
    pass


def down_relays(lines):
    """The relays that reported status DOWN, sorted, each once."""
    pass
