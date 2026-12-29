"""Read only the loopback practice table and store verified inventory rows."""
import json
import sqlite3
import tempfile
from pathlib import Path

from bowl_sdk import Browser
from openpyxl import Workbook, load_workbook

with Browser.current(capabilities=["metadata", "extract"]) as browser:
    page = browser.authorized_tab()
    if page.origin() != "http://127.0.0.1:8767" or page.title() != "Bowl inventory practice":
        raise ValueError("Select the loopback inventory page")
    tables = page.extract_tables()
if len(tables) != 1 or tables[0][-2:] != [["Pen", "12"], ["Notebook", "8"]]:
    raise ValueError("Unexpected or incomplete inventory")
rows = [(item, int(quantity)) for item, quantity in tables[0][-2:]]
folder = Path(tempfile.mkdtemp(dir=".", prefix="inventory-"))
book = Workbook()
book.active.append(["Product", "Quantity"])
for row in rows:
    book.active.append(row)
out = folder / "inventory.xlsx"
book.save(out)
assert list(load_workbook(out).active.values)[1:] == rows
db = sqlite3.connect(folder / "inventory.sqlite")
try:
    with db:
        db.execute("CREATE TABLE items(name TEXT PRIMARY KEY, quantity INTEGER)")
        db.executemany("INSERT INTO items VALUES (?,?)", rows)
    summary = dict(db.execute("SELECT name, quantity FROM items WHERE quantity >= 10"))
    (folder / "restock.json").write_text(json.dumps(summary), encoding="utf8")
finally:
    db.close()
print("Saved", folder.name)
