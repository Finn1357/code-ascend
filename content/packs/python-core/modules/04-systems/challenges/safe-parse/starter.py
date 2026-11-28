# MISSION: SAFE PARSE
# Make the readings pipeline resilient. See the briefing for the exact rules.


def parse_reading(text):
    # TODO: validate and convert, raise ValueError for invalid readings
    return float(text)


def average_reading(texts):
    # TODO: skip invalid readings, raise ValueError("no valid readings") if none are valid
    values = [parse_reading(t) for t in texts]
    return sum(values) / len(values)


if __name__ == "__main__":
    print(average_reading(["1", "x", "3"]))
