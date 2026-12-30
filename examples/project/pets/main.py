"""Preview locally. Use --submit only on the supplied practice form."""
import argparse
import base64
import json
import os
import time
from pathlib import Path

from helpers import read_pets

parser = argparse.ArgumentParser()
parser.add_argument("--data", default="pets.txt")
parser.add_argument("--submit", action="store_true")
parser.add_argument("--port", type=int, default=8768)
parser.add_argument("--evidence", action="store_true")
args = parser.parse_args()
pets = read_pets(args.data)
for pet in pets:
    print(pet["id"], "calculated age", pet["age"])
if not args.submit:
    print("Preview only. No changes.")
    raise SystemExit()

from bowl_sdk import Browser

with Browser.current(capabilities=["metadata", "discover", "interact", "extract"]) as browser:
    page = browser.authorized_tab()
    if page.origin() != f"http://127.0.0.1:{args.port}" or page.title() != "Bowl pet practice":
        raise ValueError("Wrong practice page")
    for index, row in enumerate(pets, 1):
        token = row["id"]
        receipt = f"Saved [{token}]"
        if receipt in page.extract_text():
            raise ValueError("Existing receipt. Check the destination.")
        # Exclusive creation blocks duplicate attempts after a crash or timeout.
        journal = Path(f"receipt-{token}.jsonl")
        with journal.open("x", encoding="utf-8") as log:
            def record(status, message):
                log.write(json.dumps(dict(id=token, status=status, message=message)) + "\n")
                log.flush()
                os.fsync(log.fileno())

            record("started", "")
            for field, key in [("Pet ID", "id"), ("Pet name", "name"), ("Age", "age"), ("Animal", "kind")]:
                print(f"{index}/{len(pets)} • {token} • filling {field}", flush=True)
                page.locator(field).one().fill(row[key])
                time.sleep(0.4)
            print(token, "• submitting once", flush=True)
            page.locator("Save pet").one().click()
            page.wait_for_text(receipt)
            if receipt not in page.extract_text():
                raise ValueError("Uncertain outcome. Reconcile manually.")
            record("confirmed", receipt)
            print(receipt, flush=True)
        if index < len(pets):
            time.sleep(2)

    if args.evidence:
        for fmt in ("html", "png", "responses"):
            result = page.evidence(fmt)
            data = result["data"]
            content = base64.b64decode(data, validate=True) if fmt == "png" else data.encode()
            suffix = {"html": "html.txt", "png": "png", "responses": "json"}[fmt]
            with Path("practice." + suffix).open("xb") as output:
                output.write(content)
            print(fmt, "saved", "with omissions" if result["incomplete"] else "")
