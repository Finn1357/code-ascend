# MISSION: DOWNLOAD SORTER
# Sort a messy downloads folder by file type. Work with the names only — use pathlib, not string splitting.
from pathlib import PurePath


def extension(name):
    """The suffix in lower case without the dot: "Report.PDF" → "pdf"; "" when there is none."""
    return PurePath(name).suffix.lower().lstrip(".")


def safe_name(name):
    """Spaces in the stem become "_", the suffix becomes lower case: "Crew Photo.JPG" → "Crew_Photo.jpg"."""
    path = PurePath(name)
    return path.stem.replace(" ", "_") + path.suffix.lower()


def sort_downloads(names):
    """{extension: sorted list of names}; names without an extension go under "other"."""
    groups = {}
    for name in names:
        groups.setdefault(extension(name) or "other", []).append(name)
    return {key: sorted(files) for key, files in groups.items()}
