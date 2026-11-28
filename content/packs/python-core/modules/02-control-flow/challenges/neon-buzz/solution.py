def neon_word(n):
    if n % 15 == 0:
        return "NEONBUZZ"
    if n % 3 == 0:
        return "NEON"
    if n % 5 == 0:
        return "BUZZ"
    return str(n)


def neon_buzz(n):
    text = ""
    for i in range(1, n + 1):
        text += neon_word(i) + " "
    return text.strip()


if __name__ == "__main__":
    print(neon_buzz(15))
