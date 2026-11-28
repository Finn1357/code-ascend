# MISSION: SIGNAL FORMATTER
# Complete format_signal(). Only the two lines marked TODO need changes.


def format_signal(name, strength, channel):
    """Return a status line like 'NOVA | 87.5% | CH-07'."""
    label = name.upper()
    # TODO: strength with exactly one decimal place plus "%", e.g. "87.5%"
    strength_text = ...
    # TODO: channel as two digits with a leading zero, e.g. "CH-07"
    channel_text = ...
    return f"{label} | {strength_text} | {channel_text}"


if __name__ == "__main__":
    print(format_signal("nova", 87.456, 7))
