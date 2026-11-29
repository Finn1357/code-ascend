alpha = {"ada", "kai", "ix"}
beta = {"kai", "vex"}
print(sorted(alpha | beta))
print(len(alpha & beta), sorted(alpha - beta))
point = 3, 4
x, y = point
print(x * y, type(point).__name__)
first, *rest = [10, 20, 30]
print(first, rest)
print(set("listen") == set("silent"))
