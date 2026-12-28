"""Process synthetic records in the Studio or the Python registration example."""
import json
import re
import sys


def classify(rows):
    seen = set()
    for row in rows:
        roll = row.get("roll_number", "")
        marks = row.get("marks", "")
        if not (re.fullmatch(r"[0-9]{3}", roll) and row["name"].strip()
                and row["course"].strip() and re.fullmatch(r"[^@\s]+@[^@.\s]+\.[^@\s]+", row["email"])
                and re.fullmatch(r"[0-9]{1,3}", marks) and int(marks) <= 100):
            yield "invalid", row
        elif roll in seen:
            yield "duplicate", row
        else:
            seen.add(roll)
            yield "eligible" if int(marks) >= 40 else "ineligible", row


if __name__ == "__main__":
    payload = json.load(sys.stdin)
    assert payload["version"] == 1
    print(json.dumps({"version": 1, "rows": [r for state, r in classify(payload["rows"]) if state == "eligible"]}))
