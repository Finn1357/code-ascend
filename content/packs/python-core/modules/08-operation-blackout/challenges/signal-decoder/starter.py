# SIGNAL DECODER — raw readings look like "relay-7:87.456:3"  (relay : strength in % : channel)


def decode(raw):
    """"RELAY-07 | 87.5% | CH-03" for a valid reading, None for anything else."""
    pass


def decode_all(raws):
    """{"decoded": [...], "rejected": n} — valid readings in input order, invalid ones counted."""
    pass
