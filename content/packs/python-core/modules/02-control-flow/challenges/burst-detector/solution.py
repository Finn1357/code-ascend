def longest_burst(signal):
    best = 0
    current = 0
    previous = ""
    for pulse in signal:
        if pulse == previous:
            current += 1
        else:
            current = 1
        previous = pulse
        if current > best:
            best = current
    return best


if __name__ == "__main__":
    print(longest_burst("aaabbbbcc"))  # expected: 4
