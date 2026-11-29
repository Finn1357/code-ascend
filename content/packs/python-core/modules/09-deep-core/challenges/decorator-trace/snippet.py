from functools import wraps


def tag(label):
    def decorate(func):
        @wraps(func)
        def wrapper(*args):
            print(f"[{label}] {func.__name__}")
            return func(*args)
        return wrapper
    return decorate


@tag("outer")
@tag("inner")
def ping(n):
    print("ping", n)
    return n + 1


print(ping(1))
print(ping.__name__)
