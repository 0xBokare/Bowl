"""Preview locally. Use --submit only on the supplied practice form."""
import argparse
import base64
import fcntl
import hashlib
import json
import os
import stat
import time
from pathlib import Path

from helpers import read_pets

def check_receipt(page, token, expected):
    result = page.dom_find(f"visible:#receipts>li&text~={token}")
    rows = result["rows"]
    if result["more"]:
        raise ValueError("Incomplete receipt search. Check the destination.")
    if not expected:
        if rows or f"Saved [{token}]" in page.extract_text():
            raise ValueError("Existing message. Check the destination.")
        return
    if (len(rows) != 1 or not rows[0]["visible"] or rows[0]["children"] != 1
            or rows[0]["text"] != f"Saved [{token}]"):
        raise ValueError("Uncertain outcome. Reconcile manually.")


def entry(token, status):
    return (json.dumps(dict(id=token, status=status, batch=batch,
                            message="" if status == "started" else f"Saved [{token}]")) + "\n").encode()


def history(token, repair=False):
    path = Path(f"receipt-{token}.jsonl")
    flags = os.O_NOFOLLOW | os.O_NONBLOCK | (os.O_RDWR if repair else os.O_RDONLY)
    try:
        fd = os.open(path, flags)
    except FileNotFoundError:
        return "pending"
    with os.fdopen(fd, "r+b" if repair else "rb") as log:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
            raise ValueError("Expected a regular private journal")
        raw = log.read(2048)
        first = entry(token, "started")
        if raw == first + entry(token, "confirmed"):
            return "confirmed"
        if raw != first:
            raise ValueError(f"Changed or legacy journal for {token}. Review manually.")
        if repair:
            log.write(entry(token, "confirmed"))
            log.flush()
            os.fsync(fd)
            return "confirmed"
        return "unresolved"


parser = argparse.ArgumentParser(allow_abbrev=False)
parser.add_argument("--data", action="append")
mode = parser.add_mutually_exclusive_group()
mode.add_argument("--submit", action="store_true")
mode.add_argument("--audit", action="store_true")
mode.add_argument("--reconcile", choices=["P01", "P02"])
parser.add_argument("--resume", action="store_true")
parser.add_argument("--port", type=int, default=8768)
parser.add_argument("--evidence", action="store_true")
args = parser.parse_args()
if (args.resume or args.evidence) and not args.submit:
    parser.error("--resume and --evidence require --submit")
if args.data and len(args.data) != 1:
    parser.error("Choose exactly one roster with --data")
args.data = args.data[0] if args.data else "pets.txt"
pets = read_pets(args.data)
if args.submit or not (args.audit or args.reconcile):
    for pet in pets:
        print(pet["id"], "calculated age", pet["age"])
if not (args.submit or args.audit or args.reconcile):
    print("Preview only. No changes.")
    raise SystemExit()

origin = f"http://127.0.0.1:{args.port}"
batch = hashlib.sha256(json.dumps([origin, pets], sort_keys=True).encode()).hexdigest()
states = {row["id"]: history(row["id"]) for row in pets}
# A missing journal (including the last one) must never authorize another click.
attempts = {p.name for p in Path.cwd().glob("pet-attempt-*.sha256")}
recorded = [key for key, state in states.items() if state != "pending"]
if recorded != list(states)[:len(recorded)] or attempts != {f"pet-attempt-{key}.sha256" for key in recorded}:
    raise ValueError("Missing journal or attempt marker. Review the original destination.")
for key in recorded:
    marker = Path(f"pet-attempt-{key}.sha256")
    expected = f"{key},{batch}\n".encode()
    if (marker.is_symlink() or not marker.is_file() or marker.stat().st_size != len(expected)
            or marker.read_bytes() != expected):
        raise ValueError("Changed attempt marker. Review the original destination.")
for token, state in states.items():
    print(token, state, flush=True)
if args.audit:
    raise SystemExit(1 if "unresolved" in states.values() else 0)
if args.reconcile:
    if states.get(args.reconcile) != "unresolved":
        parser.error("Select a started, unresolved ID from this batch")
else:
    if "unresolved" in states.values() or ("confirmed" in states.values() and not args.resume):
        parser.error("Review history with --audit before continuing")
    pets = [row for row in pets if states[row["id"]] == "pending"]
    if not pets:
        print("All records already confirmed.")
        raise SystemExit()

from bowl_sdk import Browser

caps = ["metadata", "dom"]
if args.submit:
    caps.extend(["discover", "interact", "extract"])
with Browser.current(capabilities=caps) as browser:
    page = browser.authorized_tab()
    if page.origin() != origin or page.title() != "Bowl pet practice":
        raise ValueError("Wrong practice page")
    if args.reconcile:
        check_receipt(page, args.reconcile, True)
        print(args.reconcile, history(args.reconcile, repair=True))
        raise SystemExit()
    for index, row in enumerate(pets, 1):
        token = row["id"]
        receipt = f"Saved [{token}]"
        check_receipt(page, token, False)
        marker = os.open(f"pet-attempt-{token}.sha256", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(marker, "wb") as out:
            out.write(f"{token},{batch}\n".encode())
            out.flush()
            os.fsync(out.fileno())
        journal = Path(f"receipt-{token}.jsonl")
        fd = os.open(journal, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "wb") as log:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)

            def record(status):
                log.write(entry(token, status))
                log.flush()
                os.fsync(fd)

            record("started")
            for field, key in [("Pet ID", "id"), ("Pet name", "name"), ("Age", "age"), ("Animal", "kind")]:
                print(f"{index}/{len(pets)} • {token} • filling {field}", flush=True)
                page.locator(field).one().fill(row[key])
                time.sleep(0.4)
            print(token, "• submitting once", flush=True)
            page.locator("Save pet").one().click()
            page.wait_for_text(receipt)
            check_receipt(page, token, True)
            record("confirmed")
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
