"""Two synthetic students on the loopback classroom page only."""
import csv
import time
from datetime import date
from pathlib import Path

from bowl_sdk import BowlError, Browser

ORIGIN = "http://127.0.0.1:8765"
FIELDS = ("Student name", "Birth date", "School subject", "Exam marks", "Grade result")


def prepare(row):
    dob = date.fromisoformat(row["dob"])
    marks, maximum = int(row["marks"]), int(row["maximum"])
    if not 0 <= marks <= maximum or maximum <= 0 or dob > date.today():
        raise ValueError("Check date and marks")
    name, subject = row["name"].strip(), row["subject"].strip()
    if not name or not subject:
        raise ValueError("Missing name or subject")
    percentage = 100 * marks / maximum
    result = "Pass" if percentage >= 40 else "Fail"
    return name, dob.isoformat(), subject, f"{marks}/{maximum}", f"{percentage:.1f}% {result}"


def main():
    with Path(__file__).with_name("students.csv").open(encoding="utf-8-sig", newline="") as source:
        rows = [prepare(row) for row in csv.DictReader(source)]
    if not 1 <= len(rows) <= 2:
        raise ValueError("This demo allows one or two records per run")
    with Browser.current(capabilities=["metadata", "discover", "interact", "extract"]) as browser:
        page = browser.authorized_tab()
        if page.origin() != ORIGIN or page.title() != "Local classroom":
            raise RuntimeError("Open the local classroom first")
        if "Receipt " in page.extract_text():
            raise RuntimeError("Review existing submissions before starting over")
        for number, values in enumerate(rows, 1):
            if number > 1:
                time.sleep(10)
            for label, value in zip(FIELDS, values):
                page.locator(label).one().fill(value)
            page.locator("Register student").one().click()
            page.wait_for_text(f"Receipt {number} " + " | ".join(values))
            print(f"Verified record {number} of {len(rows)}")


if __name__ == "__main__":
    try:
        main()
    except BowlError as exc:
        raise SystemExit(f"{exc.code} — check the last receipt before retrying") from None
