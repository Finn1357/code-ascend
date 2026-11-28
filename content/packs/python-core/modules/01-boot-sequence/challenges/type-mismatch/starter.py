# MISSION: TYPE MISMATCH
# The status display crashes when it shows an operator's level.
# Fix both functions so the tests pass. Run the tests to see the error first.


def status_line(callsign, level):
    return "Operator " + callsign + " // level " + level


def next_level_line(callsign, level):
    next_level = level + "1"
    return "Operator " + callsign + " // next level " + str(next_level)


if __name__ == "__main__":
    print(status_line("Nova", 3))
    print(next_level_line("Nova", 3))
