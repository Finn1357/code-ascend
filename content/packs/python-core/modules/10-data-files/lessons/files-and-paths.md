---
id: files-and-paths
title: Files & Paths
skills: [py.files, py.context-managers]
minutes: 14
summary: pathlib instead of string juggling — names, suffixes, parents, joining with / — and reading and writing text files with an explicit encoding.
---

A path like `logs/2077/relay.LOG` has parts: a folder, a name, a stem, a suffix. Cutting strings by hand (`name.split(".")[-1]`) breaks on the first unusual name. **`pathlib`** knows the rules and works on Windows, macOS and Linux alike.

```python run
from pathlib import PurePosixPath

report = PurePosixPath("logs/2077/relay.LOG")
print(report.name, report.stem, report.suffix, report.suffix.lower())
print(report.parent, report.parent.name)
print(report.with_suffix(".txt"))
print(PurePosixPath("logs") / "2077" / "relay.log")
print(PurePosixPath("archive.tar.gz").suffixes, PurePosixPath(".bashrc").suffix == "")
```

```output
relay.LOG relay .LOG .log
logs/2077 2077
logs/2077/relay.txt
logs/2077/relay.log
['.tar', '.gz'] True
```

In real programs you use `Path`, which stands for the paths of your own system and can touch the disk. This lesson uses `PurePosixPath` for the pure path examples only so the output looks the same on every system (Windows would print backslashes).

:::breakdown
```python
PurePosixPath("logs") / "2077" / "relay.log"
```
- `PurePosixPath("logs")` — a path object, not a string.
- `/` — joins path parts with the right separator; no `+ "/" +` and no doubled slashes.
- `"relay.log"` — strings can be joined on directly.
:::

## Reading and writing files

`Path.write_text` and `Path.read_text` open, write or read, and close the file in one call. `glob` finds files by pattern, `iterdir` lists a folder.

```python run
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory() as folder:
    base = Path(folder)
    (base / "alpha.log").write_text("boot\nerror: fan\nok\n", encoding="utf-8")
    (base / "beta.log").write_text("error: power\n", encoding="utf-8")
    (base / "notes.txt").write_text("not a log", encoding="utf-8")

    for log in sorted(base.glob("*.log")):
        lines = log.read_text(encoding="utf-8").splitlines()
        errors = [line for line in lines if line.startswith("error")]
        print(log.name, len(lines), errors)
    print(sorted(path.suffix for path in base.iterdir()))
```

```output
alpha.log 3 ['error: fan']
beta.log 1 ['error: power']
['.log', '.log', '.txt']
```

For large files, read line by line with `with path.open(encoding="utf-8") as file:` and `for line in file:` — the file is never loaded into memory as a whole.

| Task | pathlib |
|---|---|
| Name with / without suffix | `path.name`, `path.stem` |
| Suffix | `path.suffix` (`".log"`), all of them: `path.suffixes` |
| Folder | `path.parent` |
| Join | `folder / "file.txt"` |
| Exists? | `path.exists()`, `path.is_file()`, `path.is_dir()` |
| Read / write text | `path.read_text(encoding="utf-8")`, `path.write_text(text, encoding="utf-8")` |
| Find files | `folder.glob("*.log")`, recursively `folder.rglob("*.log")` |

:::mistake
**No encoding.** `open(path)` without `encoding=` uses the system's default — UTF-8 on Linux and macOS, often a different one on Windows. A file with `ü` or `→` written on one machine is garbled or crashes on another. Always pass `encoding="utf-8"` for text files.
:::

:::mistake
**Splitting names by hand.** `"archive.tar.gz".split(".")[1]` is `"tar"`, and `".bashrc".split(".")[-1]` claims the file has the suffix `bashrc`. `Path(name).suffix` gives `".gz"` and `""` — the rules for dotfiles and several dots are built in.
:::

:::try
Press **Experiment** on the second block and change the pattern to `"*"` — then to `"*.txt"`. Which files does `glob` find?
:::

:::check
? `Path("Crew Photo.JPG")` — what are `.stem` and `.suffix`?
- `"Crew"` and `"Photo.JPG"`
- [x] `"Crew Photo"` and `".JPG"`
- `"Crew Photo"` and `"jpg"`
- `"Crew Photo.JPG"` and `""`
> The suffix is the part from the last dot on, dot included, case unchanged. The stem is the name without it.
:::
