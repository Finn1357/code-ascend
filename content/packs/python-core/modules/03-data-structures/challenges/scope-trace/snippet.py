level = "global"


def show():
    return level


def shadow():
    level = "local"
    return level


def make():
    level = "enclosing"

    def inner():
        return level

    return inner


def bump(values=None):
    values = values or []
    values.append(len(values))
    return values


print(show(), shadow(), make()())
print(level)
print(bump(), bump(), bump([7]))
