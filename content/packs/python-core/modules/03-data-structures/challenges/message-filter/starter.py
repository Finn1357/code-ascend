# MISSION: MESSAGE FILTER
# Complete filter_messages(). Only the TODO lines need code.


def filter_messages(messages, keyword):
    """Return the stripped, non-empty messages that contain keyword (case-insensitive)."""
    result = []
    for message in messages:
        cleaned = message.strip()
        # TODO: skip empty messages
        # TODO: keep the message if it contains keyword, ignoring case
    return result


if __name__ == "__main__":
    print(filter_messages(["Grid online", "core breach", "  GRID down  ", ""], "grid"))
