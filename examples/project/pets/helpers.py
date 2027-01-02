import csv
from datetime import date
from pathlib import Path


def age(dob, today):
    born = date.fromisoformat(dob)
    if born > today:
        raise ValueError("Future DOB")
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


def read_pets(filename):
    with Path(filename).open(encoding="utf-8-sig", newline="") as src:
        reader = csv.DictReader(src, delimiter="|", strict=True)
        if reader.fieldnames != ["id", "name", "dob", "kind"]:
            raise ValueError("Expected id|name|dob|kind")
        rows = list(reader)
    if not 1 <= len(rows) <= 2:
        raise ValueError("Select one or two practice rows")
    seen = set()
    for row in rows:
        if None in row or not all(row.values()) or row["id"] in seen:
            raise ValueError("Missing value or repeated ID")
        seen.add(row["id"])
        if row["id"] not in {"P01", "P02"} or row["kind"] not in {"Dog", "Cat"}:
            raise ValueError("Use practice records only")
        row["age"] = str(age(row["dob"], date.today()))
    return rows
