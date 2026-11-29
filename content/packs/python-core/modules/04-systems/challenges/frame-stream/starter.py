# FRAME STREAM — the telemetry feed never ends. Process it one frame at a time.


def frames(lines):
    """Yield the integer value of every valid frame line ("+12", "-4", " 7 "); skip everything else."""
    pass


def windows(values, size):
    """Yield every run of `size` consecutive values as a tuple: (1, 2, 3), (2, 3, 4), ..."""
    pass


def take(n, iterable):
    """The first n values of any iterable, as a list — without reading further."""
    pass
