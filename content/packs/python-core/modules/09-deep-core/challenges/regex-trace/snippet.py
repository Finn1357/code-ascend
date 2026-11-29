import re

text = "id=7; id=42; ID=9; id=x"
print(re.findall(r"id=(\d+)", text))
print(re.findall(r"id=(\d+)", text, re.IGNORECASE))
print(re.sub(r"\d", "#", "R7-42"))
print(bool(re.match(r"\d+", "a1")), bool(re.search(r"\d+", "a1")))
print(re.findall(r"<.*>", "<a><b>"), re.findall(r"<.*?>", "<a><b>"))
print(re.split(r"[;,]\s*", "a, b;c ,d"))
