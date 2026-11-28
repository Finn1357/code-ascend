def average(readings):
    total = 0
    for r in readings:
        total += r
    return total / len(readings)


def load_readings(path):
    f = open(path)
    values = [float(line) for line in f]
    return values


def report(readings):
    x = average(readings)
    if x > 80:
        return "ALERT: core temperature " + str(x)
    elif x > 80 and x < 100:
        return "WARNING"
    return "OK: " + str(round(x, 1))


def run_command(cmd):
    return eval(cmd)
