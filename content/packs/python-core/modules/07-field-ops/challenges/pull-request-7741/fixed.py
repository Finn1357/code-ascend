COMMANDS = {
    "status": lambda: "OK",
    "ping": lambda: "pong",
}


def average(readings):
    if not readings:
        return 0.0
    return sum(readings) / len(readings)


def load_readings(path):
    with open(path) as f:
        return [float(line) for line in f]


def report(readings):
    temperature = average(readings)
    if temperature >= 100:
        return "ALERT: core temperature " + str(temperature)
    if temperature > 80:
        return "WARNING"
    return "OK: " + str(round(temperature, 1))


def run_command(name):
    action = COMMANDS.get(name)
    if action is None:
        raise ValueError(f"unknown command: {name}")
    return action()
