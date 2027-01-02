"""Reuse the installed offline CLI so all three interfaces evaluate the same plan."""
import argparse
import csv
import json
import subprocess
import tempfile
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--data", action="append")
files = parser.parse_args().data or ["students.xlsx", "marks.csv", "attendance.json"]
if len(files) != 3 or len({Path(p).resolve() for p in files}) != 3:
    parser.error("Provide three distinct sources")
cli = Path("node_modules/.bin/bowl-session").resolve(strict=True)
command = [str(cli), "data", "transform", *[str(Path(p).resolve()) for p in files], "--plan", "rules.json"]
rows = json.loads(subprocess.check_output(command))
rejected = json.loads(subprocess.check_output([*command, "--rejected"]))
if any(not r["name"].isascii() or not r["name"].isalpha()
       or not r["roll_number"].isascii() or not r["roll_number"].isdigit() for r in rows):
    raise ValueError("Use only the synthetic names and numbers")
folder = Path(tempfile.mkdtemp(prefix="prepared-", dir="."))
for name, value in [("eligible", rows), ("failed", rejected),
                    ("summary", {"accepted": len(rows), "rejected": len(rejected)})]:
    (folder / (name + ".json")).write_text(json.dumps(value), encoding="utf8")
with (folder / "class.csv").open("x", newline="", encoding="utf8") as stream:
    writer = csv.writer(stream, quoting=csv.QUOTE_ALL)
    writer.writerow("roll name dob subject marks maximum email".split())
    for r in rows:
        writer.writerow([r["roll_number"], r["name"], "2005-01-01", "BCA", r["total"].rstrip("0").rstrip(".") if "." in r["total"] else r["total"], "300",
                         r["name"].lower() + "@example.com"])
print(folder.name, len(rows), "eligible", len(rejected), "exceptions")
