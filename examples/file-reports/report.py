"""Count selected terms in the active tab. Export only aggregate results."""
import argparse
import csv
import gzip
import json
import tempfile
from pathlib import Path

from bowl_sdk import Browser

parser = argparse.ArgumentParser(allow_abbrev=False)
parser.add_argument("--data", action="append", type=Path, required=True)
paths = parser.parse_args().data
files = {p.suffix: p for p in paths}
if len(paths) != 2 or set(files) != {".gz", ".json"}:
    parser.error("Choose terms.json and minimum.txt.gz")
if any(p.stat().st_size > 16384 for p in paths):
    parser.error("Use small configuration files (16 KiB each)")
terms = json.loads(files[".json"].read_text(encoding="utf8"))
with gzip.open(files[".gz"], "rb") as stream:
    threshold = stream.read(17)
if (len(threshold) > 16 or not threshold.strip().isdigit()
        or not 1 <= int(threshold) <= 10000):
    parser.error("Expected a minimum count from 1 to 10000")
if (not isinstance(terms, list) or not 1 <= len(terms) <= 100
        or any(not isinstance(t, str) or not t.isascii() or not t.isalpha()
               or len(t) > 64 for t in terms)
        or len(set(terms)) != len(terms)):
    parser.error("Supply distinct ASCII words in a JSON list")

with Browser.current(capabilities=["metadata", "extract"]) as browser:
    text = browser.authorized_tab().extract_text()

counts = {term: text.count(term) for term in terms}
rows = {term: count for term, count in counts.items() if count >= int(threshold)}
report = {"counts": rows, "total": sum(rows.values())}
folder = Path(tempfile.mkdtemp(prefix="report-", dir="."))
with (folder / "counts.csv").open("x", newline="", encoding="utf8") as output:
    writer = csv.writer(output)
    writer.writerow(["term", "count"])
    writer.writerows(rows.items())
with gzip.open(folder / "summary.json.gz", "xt", encoding="utf8") as output:
    json.dump(report, output)
print("Saved", folder.name)
