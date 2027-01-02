"""Review synthetic grades offline before a bounded, explicitly requested submission."""
import argparse
import csv
import hashlib
import io
import json
import os
import re
import time
from datetime import date, datetime, timezone
from pathlib import Path

COLUMNS = "roll name dob subject marks maximum email".split()


def millionths(value):
    whole, _, fraction = value.partition(".")
    return int(whole) * 1_000_000 + int(fraction.ljust(6, "0"))


def calculate(data):
    if not 0 < len(data) <= 1048576:
        raise ValueError("Choose a CSV up to 1 MiB")
    text = data.decode("utf-8-sig")
    # The JS reader rejects blank records and quotes inside unquoted fields.
    # Embedded line breaks are invalid in every field of this roster.
    for line in io.StringIO(text, newline=None):
        if line == "\n":
            raise ValueError("Blank CSV record")
        quoted = False
        for pos, char in enumerate(line):
            if char == '"':
                if not quoted and pos and line[pos - 1] not in ',"':
                    raise ValueError("Malformed CSV quoting")
                quoted = not quoted
        if quoted:
            raise ValueError("Unclosed CSV quote or multiline field")
    reader = csv.DictReader(io.StringIO(text, newline=""), strict=True)
    if reader.fieldnames != COLUMNS:
        raise ValueError("Check the CSV headers and order against class.csv")
    rows, seen = [], set()
    for i, row in enumerate(reader, 1):
        if (i > 10000 or None in row or any(not v or not v.isprintable() or v.strip() != v
                                          or len(v.encode("utf-16-le")) > 400 for v in row.values())
                or not re.fullmatch(r"[A-Za-z0-9_-]{1,32}", row["roll"])
                or row["roll"] in seen
                or not re.fullmatch(r"[^@\s]+@[^@.\s]+\.[^@\s]+", row["email"])
                or not all(re.fullmatch(r"[0-9]{1,6}(?:\.[0-9]{1,6})?", row[k]) for k in ("marks", "maximum"))):
            raise ValueError(f"Check missing, invalid or duplicate data in record {i}")
        birth = date.fromisoformat(row["dob"])
        earned, maximum = millionths(row["marks"]), millionths(row["maximum"])
        if birth.isoformat() != row["dob"] or birth > datetime.now(timezone.utc).date() or not 0 <= earned <= maximum or not maximum:
            raise ValueError(f"Check DOB or marks in record {i}")
        seen.add(row["roll"])
        hundredths = (earned * 10000 + maximum // 2) // maximum
        row["percentage"] = f"{hundredths // 100}.{hundredths % 100:02d}".rstrip("0").rstrip(".")
        row["result"] = "Pass" if earned * 100 >= maximum * 40 else "Fail"
        rows.append(row)
    if not rows:
        raise ValueError("Empty CSV")
    return rows


def verify_receipt(page, selector, roll, template, submitted):
    prefix, suffix = template.split("{roll}")
    expected = prefix + roll + suffix
    # Filter on the validated ID, never interpolate arbitrary receipt text as a query.
    result = page.dom_find(f"visible:{selector}&text~={roll}")
    if result["more"]:
        raise RuntimeError("Incomplete receipt search. Review the portal before continuing.")
    # Substring searches also find 1010 for roll 101. Ignore only complete
    # success messages for a different valid ID. Unknown messages still block.
    def unrelated(row):
        text = row["text"]
        if not (row["visible"] and row["children"] == 1 and text.startswith(prefix) and text.endswith(suffix)):
            return False
        other = text[len(prefix):len(text) - len(suffix)]
        return other.lower() != roll.lower() and re.fullmatch(r"[A-Za-z0-9_-]{1,32}", other)

    hits = [row for row in result["rows"] if not unrelated(row)]
    if not submitted and hits:
        raise RuntimeError("Existing receipt. Review before continuing.")
    if submitted and not (len(hits) == 1 and hits[0]["visible"]
                          and hits[0]["children"] == 1 and hits[0]["text"] == expected):
        raise RuntimeError("Unconfirmed submission. Check the portal before continuing.")


def matches(path, expected):
    return (not path.is_symlink() and path.is_file() and path.stat().st_size == len(expected)
            and path.read_bytes() == expected.encode())


def main():
    ap = argparse.ArgumentParser(allow_abbrev=False)
    ap.add_argument("--data", required=True, type=Path, action="append")
    ap.add_argument("--start", type=int)
    ap.add_argument("--reconcile", type=int)
    ap.add_argument("--audit", action="store_true")
    ap.add_argument("--resume", action="store_true")
    ap.add_argument("--submit", action="store_true")
    args = ap.parse_args()
    if len(args.data) != 1:
        ap.error("Choose exactly one roster with --data")
    args.data = args.data[0]
    if ((args.audit and args.submit) or (args.resume and not args.submit)
            or ((args.resume or args.audit) and args.start is not None)):
        ap.error("Choose --audit alone or --submit with either --resume or --start")
    if args.reconcile is not None and (args.start is not None or args.submit or args.audit or args.resume):
        ap.error("Use --reconcile N alone")
    if args.start is None:
        args.start = 1
    with args.data.open("rb") as f:
        data = f.read(1048577)
    rows = calculate(data)
    form = Path(__file__).with_name("form.json").read_bytes()
    cfg = json.loads(form.decode("utf8"))
    fields = cfg["fields"]
    labels = [*fields.values(), cfg["button"]]
    if (not fields or not fields.keys() <= rows[0].keys() or "roll" not in fields
            or any(not isinstance(s, str) or not s.strip() for s in labels)
            or len(set(labels)) != len(labels) or cfg["receipt"].count("{roll}") != 1
            or cfg["receipt"].endswith("{roll}") or not cfg["title"].strip()):
        raise ValueError("Review form.json and include a delimited receipt")
    selector = cfg.get("receiptSelector", "#receipts>li")
    if (not re.fullmatch(r"#[A-Za-z_][A-Za-z0-9_-]{0,47}(?:>[A-Za-z][A-Za-z0-9-]{0,19})?", selector)
            or len(cfg["receipt"].encode("utf-16-le")) > 200
            or cfg["receipt"].strip() != cfg["receipt"] or not cfg["receipt"].isprintable()):
        raise ValueError("Use a short single-line receipt and #id or #id>tag receiptSelector")
    size = 12 // len(labels)
    if not 1 <= args.start <= len(rows):
        raise ValueError("Check --start")
    print(f"{len(rows)} records, up to {size} per session")
    if not args.submit and not args.audit and args.reconcile is None:
        for i, row in enumerate(rows[:20], 1):
            print(i, row["percentage"], row["result"])
        with os.fdopen(os.open("grades.csv", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as f:
            out = csv.writer(f)
            out.writerow(["record", "percentage", "result"])
            out.writerows((i, r["percentage"], r["result"]) for i, r in enumerate(rows, 1))
        print("Preview only. Saved grades.csv")
        return

    digest = hashlib.sha256(data + b"\0" + form).hexdigest()
    header = "record,status,batch\n"
    logs = {p.name for p in Path.cwd().glob("submission-*.csv") if re.fullmatch(r"submission-[0-9]+\.csv", p.name)}
    proofs = {p.name for p in Path.cwd().glob("reconciliation-*.csv")
              if re.fullmatch(r"reconciliation-[0-9]+\.csv", p.name)}
    if args.reconcile is not None and not 1 <= args.reconcile == len(logs):
        raise ValueError("Only the last started row can be reconciled")
    attempts = {p.name for p in Path.cwd().glob("college-attempt-*.sha256")}
    if attempts != {f"college-attempt-{i}.sha256" for i in range(1, len(logs) + 1)}:
        raise ValueError("Missing journal or attempt marker. Check submission history manually.")
    if args.resume or args.audit or args.reconcile is not None:
        if len(logs) > len(rows):
            raise ValueError("Check submission history against the roster")
        args.start = len(logs) + 1
    if logs != {f"submission-{i}.csv" for i in range(1, args.start)}:
        raise ValueError("Check submission history and --start before continuing")
    if not proofs <= {f"reconciliation-{i}.csv" for i in range(1, args.start)}:
        raise ValueError("Orphan reconciliation. Check submission history")
    for i in range(1, args.start):
        if not matches(Path(f"college-attempt-{i}.sha256"), f"{i},{digest}\n"):
            raise ValueError(f"Unconfirmed or changed batch at record {i}. Review portal receipts.")
        log = Path(f"submission-{i}.csv")
        proof = Path(f"reconciliation-{i}.csv")
        started = header + f"{i},started,{digest}\n"
        complete = started + f"{i},confirmed,{digest}\n"
        verified = header + f"{i},reconciled,{digest}\n"
        if proof.name in proofs:
            valid = matches(log, started) and matches(proof, verified)
        elif args.reconcile == i and matches(log, started):
            from bowl_sdk import Browser
            with Browser.current(capabilities=["metadata", "dom"]) as browser:
                page = browser.authorized_tab()
                if page.origin() != cfg["origin"] or page.title() != cfg["title"]:
                    raise ValueError("Wrong page. Check the original destination.")
                roll = rows[i - 1]["roll"]
                verify_receipt(page, selector, roll, cfg["receipt"], True)
            if not matches(log, started):
                raise ValueError("Journal changed during verification")
            with os.fdopen(os.open(proof, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as out:
                out.write(verified.encode())
                out.flush()
                os.fsync(out.fileno())
            print(f"Reconciled record {i}. No submission sent.")
            return
        else:
            valid = matches(log, complete)
        if not valid:
            raise ValueError(f"Unconfirmed or changed batch at record {i}. Review portal receipts.")
        if args.reconcile == i:
            raise ValueError("Record already confirmed")
    if args.audit or args.start > len(rows):
        print(f"Journal confirmed {len(logs)} of {len(rows)}.",
              "Complete." if args.start > len(rows) else f"Next --start {args.start}")
        return
    from bowl_sdk import Browser
    with Browser.current(capabilities=["metadata", "discover", "interact", "extract", "dom"]) as browser:
        page = browser.authorized_tab()
        if page.origin() != cfg["origin"] or page.title() != cfg["title"]:
            raise ValueError("Wrong page. No submission started.")
        if args.start > 1:
            time.sleep(10)
        last = min(len(rows), args.start + size - 1)
        for i in range(args.start, last + 1):
            row = rows[i - 1]
            receipt = cfg["receipt"].replace("{roll}", row["roll"])
            verify_receipt(page, selector, row["roll"], cfg["receipt"], False)
            if receipt in page.extract_text():
                raise RuntimeError(f"Existing receipt for record {i}. Review before continuing.")
            # Check the whole mapping in one scan, then resolve again before each action.
            scan = page.scan(100)
            if scan.possibly_truncated:
                raise RuntimeError("Incomplete scan. Inspect the form before continuing.")
            for label in labels:
                hits = [e for e in scan.elements if e.name == label]
                if len(hits) != 1 or not hits[0].visible or not hits[0].enabled:
                    raise RuntimeError("A control is missing, ambiguous or unavailable.")
            # Reserve this position independently of its receipt before any page write.
            marker = os.open(f"college-attempt-{i}.sha256", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(marker, "wb") as out:
                out.write(f"{i},{digest}\n".encode())
                out.flush()
                os.fsync(out.fileno())
            fd = os.open(f"submission-{i}.csv", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, "w") as f:
                f.write(header + f"{i},started,{digest}\n")
                f.flush()
                os.fsync(fd)
                for key, label in fields.items():
                    time.sleep(0.2)  # Pace discovery and writes within the session rate limit.
                    page.locator(label).one().fill(row[key])
                page.locator(cfg["button"]).one().click()
                page.wait_for_text(receipt)
                verify_receipt(page, selector, row["roll"], cfg["receipt"], True)
                f.write(f"{i},confirmed,{digest}\n")
                f.flush()
                os.fsync(fd)
            print(f"Confirmed record {i}", flush=True)
            if i < last:
                time.sleep(10)
        print("Finished" if last == len(rows) else f"Review receipts. Next --start {last + 1}")


if __name__ == "__main__":
    main()
