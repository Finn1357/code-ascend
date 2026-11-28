signals = ["alpha", "beta"]
backup = signals
snapshot = signals[:]
signals.append("gamma")
backup.remove("alpha")
print(signals)
print(backup)
print(snapshot)
print(len(signals) + len(snapshot))
