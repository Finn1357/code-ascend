# LEAKY SESSION — repaired.
from contextlib import contextmanager


@contextmanager
def session(sensor, log):
    """Open the sensor, give the block a read() function, and always close with the number of readings."""
    log.append(f"open {sensor}")
    readings = []

    def read(value):
        readings.append(value)
        return len(readings)

    try:
        yield read
    finally:
        log.append(f"close {sensor}: {len(readings)} readings")
