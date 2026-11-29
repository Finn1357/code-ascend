# LEAKY SESSION — the sensor stays open whenever a reading goes wrong, and the close log always says 0.
from contextlib import contextmanager


@contextmanager
def session(sensor, log):
    """Open the sensor, give the block a read() function, and always close with the number of readings."""
    log.append(f"open {sensor}")
    readings = []

    def read(value):
        readings.append(value)
        return len(readings)

    count = len(readings)
    yield read
    log.append(f"close {sensor}: {count} readings")
