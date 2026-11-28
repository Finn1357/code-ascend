def parse_reading(text):
    cleaned = text.strip()
    if cleaned == "":
        raise ValueError("empty reading")
    value = float(cleaned)
    if value < 0:
        raise ValueError("negative reading")
    return value


def average_reading(texts):
    values = []
    for text in texts:
        try:
            values.append(parse_reading(text))
        except ValueError:
            continue
    if not values:
        raise ValueError("no valid readings")
    return sum(values) / len(values)


if __name__ == "__main__":
    print(average_reading(["1", "x", "3"]))
