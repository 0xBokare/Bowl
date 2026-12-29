"""Generate synthetic, public practice files only."""
from pathlib import Path
from openpyxl import Workbook

book = Workbook()
sheet = book.active
sheet.append(["student_id", "name", "roll_number"])
for i, name in enumerate(["Aarav", "Diya", "Mira", "Asha", "Dev", "Neel", "Isha"], 1):
    sheet.append([f"{i:04d}", name, str(100 + i)])
with Path("students.xlsx").open("xb") as stream:
    book.save(stream)
