import time


def find_duplicates(ids):
    seen = set()
    duplicates = set()
    for item in ids:
        if item in seen:
            duplicates.add(item)
        else:
            seen.add(item)
    return sorted(duplicates)


if __name__ == "__main__":
    for size in (500, 1000, 2000):
        data = list(range(size)) + [1, 2]
        start = time.perf_counter()
        find_duplicates(data)
        elapsed = (time.perf_counter() - start) * 1000
        print(f"{size:>5} ids: {elapsed:8.1f} ms")
