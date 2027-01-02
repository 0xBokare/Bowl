"""Preview with Run File. For active-tab use supply a saved plan ID and --skip-invalid."""
import argparse
import json
import os
from pathlib import Path
from bowl_sdk import Browser, plan_batches

parser = argparse.ArgumentParser()
parser.add_argument("--data", default="enrol-data.json")
parser.add_argument("--size", type=int, default=2)
parser.add_argument("--skip-invalid", action="store_true")
parser.add_argument("workflow", nargs="?")
args = parser.parse_args()
plan = plan_batches(json.loads(Path(args.data).read_text("utf-8")), "student", args.size)
groups = plan["groups"]
print("Group sizes", [len(g["positions"]) for g in groups], "Rejected rows", plan["rejected"])
if not args.workflow:
    raise SystemExit(0)
if not 1 <= len(groups) <= 10 or (plan["rejected"] and not args.skip_invalid):
    raise ValueError("Review rejected records and choose 1–10 groups")
caps = ["metadata", "discover", "extract", "interact"]
with open(os.open("enrol-python.jsonl", os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w") as report:
    def log(positions, status):
        for position in positions:
            print(json.dumps({"row": position, "status": status}), file=report)
        report.flush()
        os.fsync(report.fileno())

    log(plan["rejected"], "invalid")
    for group in groups:
        log(group["positions"], "pending")
    for i, group in enumerate(groups):
        connect = Browser.current if i == 0 else Browser.next_stage
        with connect(capabilities=caps) as browser:
            page = browser.authorized_tab()
            if page.origin() != "http://127.0.0.1:8766" or page.title() != "Practice enrolment":
                raise ValueError("Check destination")
            log(group["positions"], "unresolved")
            result = browser.run_batch(args.workflow, group["records"]).result()
            if result["confirmed"] != len(group["positions"]):
                raise ValueError("Reconcile this group in Operations")
            log(group["positions"], "confirmed")
            print("Confirmed rows", group["positions"], flush=True)
