"""Stream a synthetic text invoice into SQLite and compute an exact discounted total."""
import csv
import json
import sqlite3
import tempfile
import time
from decimal import Decimal
from pathlib import Path

folder = Path(tempfile.mkdtemp(prefix="invoice-", dir="."))
t = time.monotonic()
with (folder / "items.tsv").open("x", newline="") as dst:
    writer = csv.writer(dst, delimiter="\t")
    writer.writerows((i, "12.50", "3") for i in range(100000))
db = sqlite3.connect(folder / "items.sqlite")
try:
    with db, (folder / "items.tsv").open(newline="") as src:
        db.execute("CREATE TABLE line(id INTEGER PRIMARY KEY, cents INTEGER)")
        rows = csv.reader(src, delimiter="\t")
        db.executemany("INSERT INTO line VALUES(?,?)", (
            (int(i), int(Decimal(price) * 100) * int(qty)) for i, price, qty in rows
        ))
    count, cents = db.execute("SELECT COUNT(*), SUM(cents) FROM line").fetchone()
    total = Decimal(cents) * Decimal("0.90") / 100
    assert count == 100000 and total == Decimal("3375000")
    summary = {"lines": count, "discounted": str(total), "seconds": round(time.monotonic()-t, 3)}
    (folder / "summary.json").write_text(json.dumps(summary), encoding="utf8")
    print(summary)
finally:
    db.close()
