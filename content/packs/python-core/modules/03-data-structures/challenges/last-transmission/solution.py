def restore_transmission(packets):
    fragments = {}
    for packet in packets:
        parts = packet.split("|")
        if len(parts) != 2:
            continue
        seq_text = parts[0].strip()
        fragment = parts[1].strip()
        if not seq_text.isdigit() or fragment == "":
            continue
        seq = int(seq_text)
        if seq not in fragments:
            fragments[seq] = fragment
    words = []
    for seq in sorted(fragments):
        words.append(fragments[seq])
    return " ".join(words)


if __name__ == "__main__":
    print(restore_transmission(["2|the core", "1|meet at", "x|noise", "3|at dawn"]))
