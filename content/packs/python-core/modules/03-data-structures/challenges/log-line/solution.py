LEVELS = ("DEBUG", "INFO", "WARN", "ERROR")


def log_line(message, *tags, level="INFO", **fields):
    """[LEVEL] message #tag1 #tag2 key=value key=value — see the briefing for the rules."""
    level = level.upper()
    if level not in LEVELS:
        raise ValueError(f"unknown level: {level}")
    parts = [f"[{level}]", message]
    parts += [f"#{tag}" for tag in tags]
    parts += [f"{key}={value}" for key, value in sorted(fields.items())]
    return " ".join(parts)
