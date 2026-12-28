"""Run once on the loopback synthetic registration fixture."""
import argparse
import csv
import json
from pathlib import Path
from time import sleep

from bowl_sdk import Browser
from prepare import classify

ORIGIN = "http://127.0.0.1:8766"
FIELDS = dict(name="Student name", email="Contact address", roll_number="Roll number",
              course="Course code", marks="Exam marks")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, default=Path(__file__).with_name("students.csv"))
    data = parser.parse_args().data
    if data.stat().st_size > 16384:
        raise ValueError("File too large")
    with data.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source, strict=True)
        if reader.fieldnames != list(FIELDS):
            raise ValueError("Unexpected CSV headers")
        rows = list(classify(reader))
    if not 1 <= len(rows) <= 20 or sum(s == "eligible" for s, _ in rows) > 2:
        raise ValueError("Use at most 20 rows and two eligible students")
    with Browser.current(capabilities=["metadata", "discover", "interact", "extract"]) as browser:
        page = browser.authorized_tab()
        if page.origin() != ORIGIN or page.title() != "Practice registration":
            raise RuntimeError("Open the local registration fixture")
        with Path("python-report.jsonl").open("x", encoding="utf8") as report:
            def record(index, status):
                print(json.dumps({"row": index, "status": status}), file=report, flush=True)

            submitted = False
            for index, (state, row) in enumerate(rows, 1):
                if state != "eligible":
                    record(index, state)
                    continue
                receipt = f"Registered [{row['roll_number']}]"
                if receipt in page.extract_text():
                    record(index, "existing")
                    continue
                if submitted:
                    sleep(10)
                record(index, "started")
                try:
                    for field, label in FIELDS.items():
                        page.locator(label).one().fill(row[field])
                    page.locator("Register student").one().click()
                    page.wait_for_text(receipt)
                except Exception:
                    record(index, "review")
                    raise
                record(index, "confirmed")
                submitted = True
    print("Registration checked")


if __name__ == "__main__":
    main()
