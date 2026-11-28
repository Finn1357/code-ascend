def format_signal(name, strength, channel):
    """Return a status line like 'NOVA | 87.5% | CH-07'."""
    label = name.upper()
    strength_text = f"{strength:.1f}%"
    channel_text = f"CH-{channel:02d}"
    return f"{label} | {strength_text} | {channel_text}"


if __name__ == "__main__":
    print(format_signal("nova", 87.456, 7))
