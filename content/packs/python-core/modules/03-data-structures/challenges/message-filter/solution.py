def filter_messages(messages, keyword):
    """Return the stripped, non-empty messages that contain keyword (case-insensitive)."""
    result = []
    for message in messages:
        cleaned = message.strip()
        if cleaned == "":
            continue
        if keyword.lower() in cleaned.lower():
            result.append(cleaned)
    return result


if __name__ == "__main__":
    print(filter_messages(["Grid online", "core breach", "  GRID down  ", ""], "grid"))
