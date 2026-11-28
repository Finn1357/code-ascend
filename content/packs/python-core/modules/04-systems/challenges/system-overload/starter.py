# MISSION: SYSTEM OVERLOAD
# find_duplicates() is correct but far too slow for the live stream. Optimise it.
import time


def find_duplicates(ids):
    duplicates = []
    for i in range(len(ids)):
        for j in range(len(ids)):
            if i != j and ids[i] == ids[j] and ids[i] not in duplicates:
                duplicates.append(ids[i])
    return sorted(duplicates)


if __name__ == "__main__":
    # Benchmark: run this before and after optimising and compare.
    for size in (500, 1000, 2000):
        data = list(range(size)) + [1, 2]
        start = time.perf_counter()
        find_duplicates(data)
        elapsed = (time.perf_counter() - start) * 1000
        print(f"{size:>5} ids: {elapsed:8.1f} ms")
