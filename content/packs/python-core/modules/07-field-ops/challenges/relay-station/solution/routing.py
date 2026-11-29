ESCALATE_AT = 8


def route_frame(frame):
    """Priority 8 or higher goes to 'alert', senders starting with 'ops' to 'ops', the rest to 'general'."""
    if frame["priority"] >= ESCALATE_AT:
        return "alert"
    if frame["sender"].startswith("ops"):
        return "ops"
    return "general"
