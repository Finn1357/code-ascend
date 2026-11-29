from collections import deque


def frames(lines):
    """Yield the integer value of every valid frame line ("+12", "-4", " 7 "); skip everything else."""
    for line in lines:
        text = line.strip()
        sign = text[:1] if text[:1] in "+-" else ""
        digits = text[len(sign):]
        if digits.isdigit():
            yield int(text)


def windows(values, size):
    """Yield every run of `size` consecutive values as a tuple: (1, 2, 3), (2, 3, 4), ..."""
    window = deque(maxlen=size)
    for value in values:
        window.append(value)
        if len(window) == size:
            yield tuple(window)


def take(n, iterable):
    """The first n values of any iterable, as a list — without reading further."""
    result = []
    if n <= 0:
        return result
    for value in iterable:
        result.append(value)
        if len(result) == n:
            break
    return result
