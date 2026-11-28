# MISSION: LAST TRANSMISSION
# Packets look like "2|the core". Restore the message — see the briefing for the rules.


def restore_transmission(packets):
    fragments = {}
    for packet in packets:
        # TODO: validate the packet and store its fragment by sequence number
        pass
    # TODO: join the fragments in sequence order
    return ""


if __name__ == "__main__":
    print(restore_transmission(["2|the core", "1|meet at", "x|noise", "3|at dawn"]))
