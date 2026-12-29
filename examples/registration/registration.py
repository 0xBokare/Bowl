"""Run once on the loopback synthetic registration fixture."""
import argparse
import csv
import json
import hashlib
import os
import io
import stat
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
    parser.add_argument("--resume", action="store_true")
    args = parser.parse_args()
    data = args.data
    if data.stat().st_size > 16384:
        raise ValueError("File too large")
    raw = data.read_bytes()
    signature = hashlib.sha256(raw).hexdigest()
    with io.StringIO(raw.decode("utf-8-sig"), newline="") as source:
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
        flags = os.O_RDWR | os.O_NOFOLLOW | os.O_APPEND | os.O_NONBLOCK
        if not args.resume:
            flags |= os.O_CREAT | os.O_EXCL
        with os.fdopen(os.open("python-report.jsonl", flags, 0o600), "r+", encoding="utf8") as report:
            info = os.fstat(report.fileno())
            if not stat.S_ISREG(info.st_mode) or info.st_size > 65536 or info.st_nlink != 1:
                raise ValueError("Unsafe report")
            previous = {}
            for line in report:
                event = json.loads(line)
                if event["batch"] != signature:
                    raise ValueError("CSV changed")
                previous[event["row"]] = event["status"]
            report.seek(0, 2)

            def record(index, status):
                print(json.dumps({"row": index, "status": status, "batch": signature}), file=report, flush=True)
                os.fsync(report.fileno())

            submitted = False
            for index, (state, row) in enumerate(rows, 1):
                if index in previous and state != "eligible":
                    continue
                if state != "eligible":
                    record(index, state)
                    continue
                receipt = f"Registered [{row['roll_number']}]"
                if receipt in page.extract_text():
                    if previous.get(index) not in ("confirmed", "existing"):
                        record(index, "existing")
                    continue
                if index in previous:
                    raise RuntimeError(f"Row {index} needs reconciliation. No matching receipt on this page")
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
