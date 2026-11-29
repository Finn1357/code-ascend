# AIRLOCK — every cycle must be logged, and a pressure warning must never kill the shift.


class PressureWarning(Exception):
    """A drop in pressure that the airlock handles itself."""


class Airlock:
    """Context manager: logs "seal" on entry and "open" on exit. See the briefing."""

    def __init__(self, log):
        self.log = log
        self.cycles = 0

    def cycle(self):
        pass

    def __enter__(self):
        pass

    def __exit__(self, exc_type, exc, tb):
        pass
