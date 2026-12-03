import json

data = {"id": 7, "tags": ("a", "b"), 1: "one", "ok": True, "none": None}
text = json.dumps(data)
print(text)

back = json.loads(text)
print(back == data, back["1"], type(back["tags"]).__name__)
print(json.dumps("Grüße"), json.dumps("Grüße", ensure_ascii=False))
print(json.loads('[1, 2.0, "3"]'))
