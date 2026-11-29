# RELAY STATION — main module. It uses frames.py and routing.py from the same folder.
# Four faults hide in these three files. Run the tests, read the traceback, follow it across files.
from frames import parse_frame
from routing import route_frame


def process(lines):
    """Parses raw lines and returns {channel: [payload, ...]} for every valid frame, in arrival order."""
    routed = {}
    for line in lines:
        frame = parse_frame(line)
        if frame is None:
            continue
        channel = route_frame(frame)
        routed[channel] = [frame["payload"]]
    return routed


def summary(lines):
    """'alert:1, general:2, ops:1' — channels sorted by name, with the number of frames each."""
    routed = process(lines)
    return ", ".join(f"{channel}:{len(items)}" for channel, items in sorted(routed.items()))


if __name__ == "__main__":
    log = ["9|OPS-7|reactor hot", "2|dock|crate arrived", "3|ops-2|shift change", "x|noise|???", "1|dock|lights on"]
    print(summary(log))
