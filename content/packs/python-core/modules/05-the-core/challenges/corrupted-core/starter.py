"""BOSS: THE CORRUPTED CORE — core diagnostics module.

Packets look like "SECTOR:ID:PAYLOAD", for example "N7:42:status ok".

STAGE 1 — STABILIZE: three planted bugs in parse_packet, checksum and merge_logs.
STAGE 2 — REBUILD:   group_by_sector and top_sectors were wiped. Re-implement them.
STAGE 3 — PURGE:     hidden tests attack the edge cases. Read every docstring.
"""


def parse_packet(raw):
    """Parse a packet into {"sector": str, "id": int, "payload": str}.

    - surrounding whitespace is ignored and the sector is upper-cased
    - the payload may itself contain ':' characters
    - raise ValueError for malformed packets: fewer than three parts,
      an empty sector, or an id that is not a whole number
    """
    parts = raw.strip().split(":")
    if len(parts) < 3:
        raise ValueError("malformed packet: " + raw)
    sector, packet_id, payload = parts
    return {"sector": sector.upper(), "id": int(packet_id), "payload": payload}


def checksum(payload):
    """Sum of the character codes (ord) of ALL characters of payload, modulo 256."""
    total = 0
    for i in range(1, len(payload)):
        total += ord(payload[i])
    return total % 256


def merge_logs(base, extra):
    """Return a NEW list with all entries of base followed by all entries of extra.

    Neither input list may be modified.
    """
    for entry in extra:
        base.append(entry)
    return base


def group_by_sector(packets):
    """Group parsed packets by sector: {"N7": [1, 3], "S1": [2]}.

    Ids are listed in the order the packets appear.
    """
    raise NotImplementedError("REBUILD: group_by_sector was wiped")


def top_sectors(packets, n):
    """The n sectors with the most packets as a list of (sector, count) pairs,
    ordered by count (highest first), then by sector name (A -> Z).
    """
    raise NotImplementedError("REBUILD: top_sectors was wiped")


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
