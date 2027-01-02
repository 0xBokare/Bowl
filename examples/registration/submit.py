"""Run against the supplied local practice site after saving hundred.json."""
import argparse
import csv
import json
import os
from pathlib import Path

from bowl_sdk import Browser

parser = argparse.ArgumentParser()
parser.add_argument("--data", default="hundred.csv")
parser.add_argument("workflow_id")
args = parser.parse_args()
with open(args.data, encoding="utf-8", newline="") as source:
    rows = list(csv.DictReader(source))
if len(rows) != 100 or any(
    row != {"roll_number": f"R{i:03}", "score": str(i % 51 + 50)} for i, row in enumerate(rows, 1)
):
    raise ValueError("Check the practice data before running")

with Browser.current(capabilities=["metadata", "discover", "extract", "interact"]) as browser:
    page = browser.authorized_tab()
    if page.origin() != "http://127.0.0.1:8766" or page.title() != "Practice registration":
        raise ValueError("Open the local registration example")
    # Reuse the same workflow ID on recovery. Reconcile pending receipts first.
    with Path("python-batch.jsonl").open("a", encoding="utf-8") as log:
        def record(state, **summary):
            print(json.dumps(dict(workflow=args.workflow_id, status=state, **summary)), file=log, flush=True)
            os.fsync(log.fileno())
        record("started")
        job = browser.run_batch(args.workflow_id, rows)
        result = job.result()
        record("completed", **result)
        print(result)
