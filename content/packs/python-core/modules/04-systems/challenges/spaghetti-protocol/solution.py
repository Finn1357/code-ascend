BIG_AMOUNT = 1000
KNOWN_TYPES = ("credit", "debit")


def describe_transaction(transaction):
    """Report line for one transaction, or None if it should be skipped."""
    kind = transaction["type"]
    amount = transaction["amount"]
    if kind not in KNOWN_TYPES or amount <= 0:
        return None
    label = kind.upper()
    if amount > BIG_AMOUNT:
        label = "BIG " + label
    return f"{label} {amount}"


def describe_transactions(transactions):
    lines = []
    for transaction in transactions:
        line = describe_transaction(transaction)
        if line is not None:
            lines.append(line)
    return lines


if __name__ == "__main__":
    print(describe_transactions([{"type": "credit", "amount": 5000}, {"type": "debit", "amount": 40}]))
