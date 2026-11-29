class PressureWarning(Exception):
    """A drop in pressure that the airlock handles itself."""


class Airlock:
    """Context manager: logs "seal" on entry and "open" on exit. See the briefing."""

    def __init__(self, log):
        self.log = log
        self.cycles = 0

    def cycle(self):
        self.cycles += 1
        self.log.append("cycle")

    def __enter__(self):
        self.log.append("seal")
        return self

    def __exit__(self, exc_type, exc, tb):
        if exc_type is not None:
            self.log.append(f"alarm: {exc_type.__name__}")
        self.log.append("open")
        return exc_type is not None and issubclass(exc_type, PressureWarning)
