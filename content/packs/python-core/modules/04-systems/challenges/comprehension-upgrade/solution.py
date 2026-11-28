def active_names(users):
    return [user["name"].upper() for user in users if user["active"]]


def scaled(values, factor):
    return [value * factor for value in values]


def index_by_id(records):
    return {record["id"]: record["name"] for record in records}


if __name__ == "__main__":
    print(active_names([{"name": "nova", "active": True}, {"name": "kai", "active": False}]))
