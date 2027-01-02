"""Submit a small synthetic roster to the loopback registration fixture."""
import argparse
import hashlib
import json
import os
import stat
from pathlib import Path
from time import sleep

from bowl_sdk import Browser
from bowl_sdk.submissions import confirmed_prefix, has_receipt, read_submission_csv
from prepare import classify

ORIGIN = "http://127.0.0.1:8766"
FIELDS = dict(name="Student name", email="Contact address", roll_number="Roll number",
              course="Course code", marks="Exam marks")
REPORT = Path("python-report.jsonl")


def receipt_present(page, roll):
    # Only three-digit IDs from classify() reach this query.
    result = page.dom_find(f"visible:#receipts>li&text~={roll}")
    return has_receipt(result, f"Registered [{roll}]")


def check_marker(index, batch, attempted):
    marker = Path(f"python-attempt-{index}.sha256")
    if marker.is_symlink() or marker.exists() != attempted:
        raise ValueError("Report and attempt markers disagree. Review this batch.")
    if attempted and (not marker.is_file() or marker.stat().st_size != 65
                      or marker.read_bytes() != (batch + "\n").encode()):
        raise ValueError("Changed attempt marker")


def main():
    parser = argparse.ArgumentParser(allow_abbrev=False)
    parser.add_argument("--data", type=Path, action="append")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--resume", action="store_true")
    mode.add_argument("--audit", action="store_true")
    args = parser.parse_args()
    if args.data and len(args.data) != 1:
        parser.error("Choose exactly one roster with --data")
    data = args.data[0] if args.data else Path(__file__).with_name("students.csv")
    with data.open("rb") as source:
        raw = source.read(16385)
    batch = hashlib.sha256(raw).hexdigest()
    rows = list(classify(read_submission_csv(raw, list(FIELDS))))
    states = [state for state, _ in rows]
    if states.count("eligible") > 2:
        raise ValueError("Use at most two eligible students")

    flags = os.O_NOFOLLOW | os.O_NONBLOCK | (os.O_RDONLY if args.audit else os.O_RDWR | os.O_APPEND)
    if not (args.resume or args.audit):
        flags |= os.O_CREAT | os.O_EXCL
    with os.fdopen(os.open(REPORT, flags, 0o600), "r" if args.audit else "r+", encoding="utf8") as report:
        info = os.fstat(report.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_size > 65536 or info.st_nlink != 1:
            raise ValueError("Unsafe report")
        previous = report.read()
        count = confirmed_prefix(previous, batch, states) if args.resume or args.audit else 0
        events = [json.loads(line) for line in previous.splitlines()]
        attempts = {event["row"] for event in events if event["status"] == "started"}
        for index in range(1, 21):
            check_marker(index, batch, index in attempts)

        if args.audit:
            print(f"Local history verified: {count}/{len(rows)} resolved, including skipped rows")
            return

        def record(index, status):
            print(json.dumps({"row": index, "status": status, "batch": batch}), file=report, flush=True)
            os.fsync(report.fileno())

        with Browser.current(capabilities=["metadata", "discover", "interact", "extract", "dom"]) as browser:
            page = browser.authorized_tab()
            if page.origin() != ORIGIN or page.title() != "Practice registration":
                raise RuntimeError("Open the local registration fixture")
            submitted = False
            for index, (state, row) in enumerate(rows, 1):
                if state != "eligible":
                    if index > count:
                        record(index, state)
                    continue
                roll = row["roll_number"]
                if submitted and index > count:
                    sleep(10)
                if receipt_present(page, roll):
                    if index > count:
                        record(index, "existing")
                    continue
                if index <= count:
                    raise RuntimeError(f"Missing receipt for row {index}. Reconcile manually.")
                fd = os.open(f"python-attempt-{index}.sha256", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                with os.fdopen(fd, "wb") as marker:
                    marker.write((batch + "\n").encode())
                    marker.flush()
                    os.fsync(fd)
                record(index, "started")
                try:
                    for field, label in FIELDS.items():
                        page.locator(label).one().fill(row[field])
                    page.locator("Register student").one().click()
                    page.wait_for_text(f"Registered [{roll}]")
                    if not receipt_present(page, roll):
                        raise RuntimeError("Missing receipt. Check the destination.")
                except Exception:
                    record(index, "review")
                    raise
                record(index, "confirmed")
                submitted = True
    print("Registration checked")


if __name__ == "__main__":
    main()
