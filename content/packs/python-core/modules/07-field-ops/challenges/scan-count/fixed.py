def add_scan(reading, log=None):
    if log is None:
        log = []
    log.append(reading)
    return log


def daily_report(day, readings):
    log = []
    for reading in readings:
        add_scan(reading, log)
    return f"{day}: {len(log)} scans"


if __name__ == "__main__":
    print(daily_report("MON", [3, 5]))
    print(daily_report("TUE", [7]))
    print(daily_report("WED", [1, 2, 9]))
