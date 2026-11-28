# MISSION: SIGNAL LOST
# Three bugs, one per function. Restore communication.

ALPHABET = "abcdefghijklmnopqrstuvwxyz"
SHIFT = 3


def decode_char(ch):
    """Undo a forward shift of SHIFT letters. Non-letters are returned unchanged."""
    if ch not in ALPHABET:
        return ch
    index = ALPHABET.index(ch)
    return ALPHABET[(index + SHIFT) % 26]


def decode_message(cipher):
    """Lower-case the cipher text and decode every character."""
    result = ""
    for ch in cipher:
        result += decode_char(ch)
    return result


def split_frames(stream):
    """Split a stream on '#', drop empty frames and decode the rest."""
    frames = []
    for raw in stream.split("#"):
        if raw == "":
            frames.append(decode_message(raw))
    return frames


if __name__ == "__main__":
    print(split_frames("Vljqdo#orvw"))
