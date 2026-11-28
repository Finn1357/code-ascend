stock = {"chip": 2, "cable": 5}
stock["chip"] += 3
stock["drone"] = stock.get("drone", 0) + 1
print(stock["chip"], stock["drone"])
print(len(stock))
for item in sorted(stock):
    print(item, stock[item])
