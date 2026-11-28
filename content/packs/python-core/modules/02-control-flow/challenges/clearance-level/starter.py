# MISSION: CLEARANCE LEVEL
# Return "ROOT", "OPERATOR", "GUEST" or "DENIED" according to the briefing.


def access_level(clearance, has_badge):
    # TODO: implement the access rules
    return "DENIED"


if __name__ == "__main__":
    print(access_level(9, True))
    print(access_level(3, True))
    print(access_level(9, False))
