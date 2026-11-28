# MISSION: COMPREHENSION UPGRADE
# These functions WORK. Refactor them into comprehensions so the quality checks pass too.


def active_names(users):
    result = []
    for user in users:
        if user["active"]:
            result.append(user["name"].upper())
    return result


def scaled(values, factor):
    result = []
    for value in values:
        result.append(value * factor)
    return result


def index_by_id(records):
    index = {}
    for record in records:
        index[record["id"]] = record["name"]
    return index


if __name__ == "__main__":
    print(active_names([{"name": "nova", "active": True}, {"name": "kai", "active": False}]))
