def access_level(clearance, has_badge):
    if not has_badge:
        return "DENIED"
    if clearance >= 8:
        return "ROOT"
    elif clearance >= 5:
        return "OPERATOR"
    elif clearance >= 1:
        return "GUEST"
    else:
        return "DENIED"


if __name__ == "__main__":
    print(access_level(9, True))
    print(access_level(3, True))
    print(access_level(9, False))
