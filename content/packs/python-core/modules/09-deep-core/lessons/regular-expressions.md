---
id: regular-expressions
title: Regular Expressions
skills: [py.regex, py.strings]
minutes: 15
summary: Find, validate, extract and replace text patterns with the re module — and know when a plain string method is the better tool.
---

`split`, `strip` and `startswith` handle text with a fixed shape. Real text is messier: *"find every relay id in this log"*, *"is this a valid time?"*, *"hide the middle digits of every access code"*. A **regular expression** (regex) describes a **pattern** of text, and Python's `re` module finds, checks and replaces it.

## The everyday functions

```python run
import re

log = "03:12 RELAY-7 E3 voltage drop; 03:40 RELAY-12 E4 fuse blown"
print(re.findall(r"RELAY-\d+", log))
print(re.search(r"E(\d)", log).group(1))
print(bool(re.fullmatch(r"\d{2}:\d{2}", "03:12")), bool(re.fullmatch(r"\d{2}:\d{2}", "3:12")))
print(re.sub(r"\d", "#", "RELAY-12"))
```

```output
['RELAY-7', 'RELAY-12']
3
True False
RELAY-##
```

| Function | Answers |
|---|---|
| `re.search(p, text)` | is the pattern **somewhere** in the text? (first match or `None`) |
| `re.fullmatch(p, text)` | is the **whole** text exactly this pattern? |
| `re.findall(p, text)` | every match, as a list |
| `re.sub(p, new, text)` | the text with every match replaced |

## Pattern building blocks

| Pattern | Matches |
|---|---|
| `\d`, `\w`, `\s` | a digit, a word character (letter, digit, `_`), whitespace |
| `[A-Z]`, `[0-5]`, `[^,]` | one character from a set (or, with `^`, not from it) |
| `+`, `*`, `?`, `{2}`, `{2,4}` | one or more, zero or more, optional, exactly 2, 2 to 4 |
| `^`, `$`, `\b` | start, end, a word boundary |
| `( … )`, `(?P<name> … )` | a group to extract — numbered or named |

:::breakdown
```python
match = re.fullmatch(r"(?P<code>[A-Z]{2})-(?P<num>\d{3})", text)
```
- `re.fullmatch(` — the whole text must match, not just a part of it.
- `r"` — a **raw string**: backslashes stay backslashes, so `\d` reaches the regex engine unchanged.
- `(?P<code>` — opens a **named group** called `code` …
- `[A-Z]{2}` — … containing exactly two upper-case letters.
- `)-(` — closes the group, then a literal dash, then opens the next group.
- `\d{3}` — exactly three digits, captured as `num`.
:::

## Extracting with groups

```python run
import re

LINE = re.compile(r"(?P<time>\d{2}:\d{2}) (?P<relay>RELAY-\d+) E(?P<level>[0-5])")
log = "03:12 RELAY-7 E3 voltage drop; 03:40 RELAY-12 E4 fuse blown; 04:00 relay-1 E9 noise"
for m in LINE.finditer(log):
    print(m["time"], m["relay"], int(m["level"]))

codes = "AC-1234-5678 and AC-9999-0001"
print(re.sub(r"AC-(\d{4})-(\d{4})", r"AC-****-\2", codes))
```

```output
03:12 RELAY-7 3
03:40 RELAY-12 4
AC-****-5678 and AC-****-0001
```

`re.compile` builds the pattern once — worth it when you use it in a loop. In a replacement, `\2` inserts what group 2 matched.

:::try
Press **Experiment** on the block above and make the relay pattern also accept lower-case `relay-1` (hint: `re.IGNORECASE` as a third argument of `re.compile`). Which line appears — and why is level `E9` still ignored?
:::

## Common mistakes

:::mistake
**A pattern without the `r` prefix.** In a normal string `"\b"` is the backspace character, not a word boundary — `re.search("\bRELAY\b", log)` quietly finds nothing. Always write patterns as raw strings: `r"\bRELAY\b"`.
:::

:::mistake
**Greedy `.*`.** `re.findall(r"<.*>", "<a><b>")` returns `['<a><b>']` — `.*` takes as much as it can. `.*?` takes as little as possible: `['<a>', '<b>']`. Better still, say what is allowed: `<[^>]*>`.
:::

:::mistake
**`search` where you meant `fullmatch`.** `re.search(r"\d{2}:\d{2}", "103:125")` finds `03:12` inside the junk and says yes. To validate a whole input, use `re.fullmatch` (or anchor the pattern with `^…$`).
:::

:::mistake
**A regex for a job `str` does better.** `text.startswith("RELAY-")`, `"," in text` or `text.split(";")` are faster to read and to run. Reach for `re` when the pattern really varies.
:::

:::check
? Which call checks that **the whole** input is a time like `03:12`?
- `re.search(r"\d\d:\d\d", text)`
- [x] `re.fullmatch(r"\d\d:\d\d", text)`
- `re.findall(r"\d\d:\d\d", text)`
- `text.find(":") == 2`
> `fullmatch` requires the pattern to cover the entire string; `search` is happy with a match anywhere inside.
:::

:::check
? `re.findall(r"\d+", "R7 to R42")` returns …
- `['7', '4', '2']`
- [x] `['7', '42']`
- `[7, 42]`
- `'742'`
> `\d+` takes as many digits as possible in one match, and `findall` returns the matches as strings.
:::
