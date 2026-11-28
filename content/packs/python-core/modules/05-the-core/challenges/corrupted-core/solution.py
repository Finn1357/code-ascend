"""BOSS: THE CORRUPTED CORE — reference solution."""


def parse_packet(raw):
    """Parse a packet into {"sector": str, "id": int, "payload": str}."""
    parts = raw.strip().split(":", 2)
    if len(parts) < 3:
        raise ValueError("malformed packet: " + raw)
    sector, packet_id, payload = parts
    if sector.strip() == "":
        raise ValueError("empty sector: " + raw)
    return {"sector": sector.strip().upper(), "id": int(packet_id), "payload": payload}


def checksum(payload):
    """Sum of the character codes (ord) of ALL characters of payload, modulo 256."""
    total = 0
    for i in range(len(payload)):
        total += ord(payload[i])
    return total % 256


def merge_logs(base, extra):
    """Return a NEW list with all entries of base followed by all entries of extra."""
    return base + extra


def group_by_sector(packets):
    """Group parsed packets by sector: {"N7": [1, 3], "S1": [2]}."""
    groups = {}
    for packet in packets:
        groups.setdefault(packet["sector"], []).append(packet["id"])
    return groups


def top_sectors(packets, n):
    """The n sectors with the most packets as (sector, count) pairs."""
    counts = {}
    for packet in packets:
        counts[packet["sector"]] = counts.get(packet["sector"], 0) + 1
    ranked = sorted(counts.items(), key=lambda pair: (-pair[1], pair[0]))
    return ranked[:n]


def diagnose(raw_packets):
    """Parse all raw packets, count the invalid ones and report the top 3 sectors."""
    packets = []
    invalid = 0
    for raw in raw_packets:
        try:
            packets.append(parse_packet(raw))
        except ValueError:
            invalid += 1
    return {"valid": len(packets), "invalid": invalid, "top": top_sectors(packets, 3)}


if __name__ == "__main__":
    print(diagnose(["N7:1:status ok", "S1:2:ping", "N7:3:time=03:14", "garbage"]))
