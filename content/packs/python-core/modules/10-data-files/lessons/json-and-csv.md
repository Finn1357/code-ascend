---
id: json-and-csv
title: JSON & CSV
skills: [py.data-formats, py.dicts]
minutes: 16
summary: json.dumps and json.loads, what changes on the way (tuples, keys, None), broken input, and csv for tables — everything as text first.
---

Programs exchange data as **text**: settings in JSON, spreadsheets exported as CSV, API answers. Python's standard library reads and writes both. The important part is not the function call — it is knowing what **changes** on the way from Python to text and back.

## JSON

```python run
import json

report = {"ship": "Nomad", "crew": ("NOVA", "ORION"), "fuel": None, "docked": True, 7: "bay"}
text = json.dumps(report)
print(text)

back = json.loads(text)
print(back["crew"], back["7"], back["fuel"])
print(json.dumps({"b": 1, "a": [1, 2]}, indent=2, sort_keys=True))
```

```output
{"ship": "Nomad", "crew": ["NOVA", "ORION"], "fuel": null, "docked": true, "7": "bay"}
['NOVA', 'ORION'] bay None
{
  "a": [
    1,
    2
  ],
  "b": 1
}
```

| Python | JSON | Back in Python |
|---|---|---|
| `dict` | object `{}` | `dict` — but every key is a **string** |
| `list`, `tuple` | array `[]` | `list` |
| `str` | string | `str` |
| `int`, `float` | number | `int` or `float` |
| `True` / `False` / `None` | `true` / `false` / `null` | `True` / `False` / `None` |
| `set`, objects, dates | — | `TypeError` when dumping |

:::breakdown
```python
json.dumps(data, indent=2, sort_keys=True)
```
- `json.dumps` — "dump string": Python value → JSON text. (`json.dump` without the *s* writes to an open file.)
- `indent=2` — one item per line, indented by two spaces: readable files and diffs.
- `sort_keys=True` — keys in alphabetical order, so the same data always gives the same text.
:::

## Broken input

`json.loads` raises `json.JSONDecodeError` for text that is not valid JSON — single quotes, trailing commas and comments are JavaScript, not JSON. `json.dumps` raises `TypeError` for values JSON cannot represent.

```python run
import json

for raw in ['{"crew": 2}', "{'crew': 2}", '{"crew": 2,}']:
    try:
        print("ok:", json.loads(raw))
    except json.JSONDecodeError as error:
        print("broken:", type(error).__name__, "at line", error.lineno)

try:
    json.dumps({"tags": {"a", "b"}})
except TypeError:
    print("a set is not JSON")
```

```output
ok: {'crew': 2}
broken: JSONDecodeError at line 1
broken: JSONDecodeError at line 1
a set is not JSON
```

`JSONDecodeError` is a subclass of `ValueError`, so `except ValueError` catches it too.

## CSV

CSV stores a table: one line per row, values separated by commas. The `csv` module handles the tricky parts — quoted values that contain commas, line endings. `io.StringIO` lets you treat a string like a file, which is handy for tests.

```python run
import csv
import io

text = "name,deck,rank\nNOVA,2,3\nORION,1,5\n"
rows = list(csv.DictReader(io.StringIO(text)))
print(rows[0])
print(sum(int(row["rank"]) for row in rows))

out = io.StringIO()
writer = csv.writer(out, lineterminator="\n")
writer.writerow(["name", "note"])
writer.writerow(["VEGA", "loves, commas"])
print(out.getvalue(), end="")
```

```output
{'name': 'NOVA', 'deck': '2', 'rank': '3'}
8
name,note
VEGA,"loves, commas"
```

:::mistake
**Forgetting that CSV is all text.** Every value from `csv.DictReader` is a `str` — `row["rank"] + 1` raises `TypeError`, and `sorted` sorts `"10"` before `"9"`. Convert numbers right after reading: `int(row["rank"])`.
:::

:::mistake
**Integer keys in JSON.** `json.loads(json.dumps({7: "bay"}))` gives `{"7": "bay"}` — JSON object keys are always strings, so `back[7]` raises `KeyError`. Convert the keys back, or use string keys from the start.
:::

:::try
Press **Experiment** on the first block and add `default=list` to `json.dumps` — then put a `set` into `report`. What does the set turn into?
:::

:::check
? `json.loads(json.dumps({"crew": ("NOVA",)}))["crew"]` — what is it?
- `("NOVA",)` — a tuple
- [x] `["NOVA"]` — a list
- `"NOVA"`
- a `TypeError`
> JSON has only one kind of array. Tuples are written as arrays and come back as lists.
:::
