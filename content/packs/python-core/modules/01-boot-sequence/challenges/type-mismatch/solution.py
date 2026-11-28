def status_line(callsign, level):
    return "Operator " + callsign + " // level " + str(level)


def next_level_line(callsign, level):
    next_level = level + 1
    return "Operator " + callsign + " // next level " + str(next_level)


if __name__ == "__main__":
    print(status_line("Nova", 3))
    print(next_level_line("Nova", 3))
