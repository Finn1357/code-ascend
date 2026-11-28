# MISSION: OFF BY ONE
# Both functions run without errors, but each loses one number. Fix them.


def countdown(start):
    """countdown(3) -> "3 2 1 LIFTOFF" """
    text = ""
    for n in range(start, 1, -1):
        text += str(n) + " "
    return text + "LIFTOFF"


def sum_range(first, last):
    """Sum of all integers from first to last, both included. sum_range(1, 4) -> 10"""
    total = 0
    for n in range(first, last):
        total += n
    return total


if __name__ == "__main__":
    print(countdown(3))
    print(sum_range(1, 4))
