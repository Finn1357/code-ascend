# MISSION: SPAGHETTI PROTOCOL
# This code WORKS. Make it clean: nesting depth <= 2, functions <= 12 lines.
# Keep the behaviour exactly the same — the tests will tell you if you break something.


def describe_transactions(d):
    r = []
    for x in d:
        if x["type"] == "credit":
            if x["amount"] > 0:
                if x["amount"] > 1000:
                    r.append("BIG CREDIT " + str(x["amount"]))
                else:
                    r.append("CREDIT " + str(x["amount"]))
        else:
            if x["type"] == "debit":
                if x["amount"] > 0:
                    if x["amount"] > 1000:
                        r.append("BIG DEBIT " + str(x["amount"]))
                    else:
                        r.append("DEBIT " + str(x["amount"]))
    return r


if __name__ == "__main__":
    print(describe_transactions([{"type": "credit", "amount": 5000}, {"type": "debit", "amount": 40}]))
