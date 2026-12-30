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
if len(tables) != 2 or tables[0][-2:] != [["Pen", "12"], ["Notebook", "8"]]:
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

# This controlled fixture has exactly five public products.
import csv
from decimal import Decimal

fields = ["id", "name", "price", "availability", "category"]
header, *items = tables[1]
if header != fields or len(items) != 5 or any(len(item) != len(fields) for item in items):
    raise ValueError("Incomplete product catalog")
products = [dict(zip(fields, item)) for item in items
            if Decimal(item[2]) < 5000 and item[3:] == ["In Stock", "Electronics"]]
expected = [["0001", "Keyboard", "1299.50", "In Stock", "Electronics"],
            ["0005", "Mouse", "499", "In Stock", "Electronics"]]
if [list(row.values()) for row in products] != expected:
    raise ValueError("Unexpected records. Stop before exporting")
with (folder / "products.csv").open("x", encoding="utf8", newline="") as dst:
    writer = csv.DictWriter(dst, fieldnames=fields)
    writer.writeheader()
    writer.writerows(products)
sheet = Workbook()
sheet.active.append(fields)
for product in products:
    sheet.active.append(list(product.values()))
sheet.save(folder / "products.xlsx")
summary = {"selected": len(products), "total": str(sum(Decimal(p["price"]) for p in products))}
for filename, data in [("products.json", products), ("summary.json", summary)]:
    with (folder / filename).open("x", encoding="utf8") as out:
        json.dump(data, out, ensure_ascii=False)
    assert json.loads((folder / filename).read_text(encoding="utf8")) == data
with (folder / "products.csv").open(encoding="utf8", newline="") as src:
    assert list(csv.reader(src)) == [fields, *expected]
assert list(map(list, load_workbook(folder / "products.xlsx").active.values)) == [fields, *expected]
print("Verified two products", summary["total"])

# Optional test on the exact synthetic sheet printed from the browser.
import sys

if "--check-practice-pdf" in sys.argv:
    from pypdf import PdfReader

    pdf = PdfReader("practice.pdf")
    text = " ".join(page.extract_text() for page in pdf.pages)
    if "Keyboard" not in text or "Mouse" not in text:
        raise ValueError("Printed catalog does not match the expected fixture")
    print("PRACTICE_PDF_PASS")
