# MISSION: GHOST IN THE MACHINE
# Events from earlier calls keep appearing in new logs. Find the ghost and remove it.


def log_event(event, log=[]):
    """Append event to log and return the log. Without a log argument, start a new empty log."""
    log.append(event)
    return log


def summarize(log):
    """'2 events: boot, scan'"""
    return f"{len(log)} events: " + ", ".join(log)


if __name__ == "__main__":
    print(log_event("boot"))
    print(log_event("scan"))  # should be ['scan'] — is it?
