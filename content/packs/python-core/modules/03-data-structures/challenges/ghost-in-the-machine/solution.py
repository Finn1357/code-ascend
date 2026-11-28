def log_event(event, log=None):
    """Append event to log and return the log. Without a log argument, start a new empty log."""
    if log is None:
        log = []
    log.append(event)
    return log


def summarize(log):
    """'2 events: boot, scan'"""
    return f"{len(log)} events: " + ", ".join(log)


if __name__ == "__main__":
    print(log_event("boot"))
    print(log_event("scan"))
