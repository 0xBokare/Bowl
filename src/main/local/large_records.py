"""Stream a local table through a private SQLite index into bounded JSONL parts."""
import argparse
import csv
import json
import os
from pathlib import Path
import re
import sqlite3
import stat
import sys
import tempfile


def checked(pairs):
    row = dict(pairs)
    if len(row) != len(pairs):
        raise ValueError("duplicate key")
    return row


def source_rows(stream, kind, delimiter):
    if kind in ("csv", "tsv"):
        reader = csv.reader(stream, delimiter="\t" if kind == "tsv" else delimiter, strict=True)
        keys = next(reader)
        for values in reader:
            if len(values) != len(keys):
                raise ValueError("changed columns")
            yield checked(list(zip(keys, values)))
    else:
        while line := stream.readline(65537):
            if len(line) > 65536:
                raise ValueError("line too large")
            yield {"text": line.rstrip("\r\n")} if kind == "txt" else json.loads(line, object_pairs_hook=checked)


def natural(text):
    return "".join(("\x01%03d%s" % (len(v.lstrip("0")), v.lstrip("0"))) if i % 2 else v
                   for i, v in enumerate(re.split("([0-9]+)", text.lower())))


def prepare(opts, stream, target):
    os.environ["SQLITE_TMPDIR"] = str(target)
    db = sqlite3.connect(target / "index.sqlite")
    db.executescript("PRAGMA cache_size=-16384; PRAGMA temp_store=FILE; PRAGMA journal_mode=OFF;"
                     "CREATE TABLE items(pos INTEGER PRIMARY KEY, k TEXT, s TEXT, visible INTEGER, body TEXT);"
                     "CREATE TABLE keys(k TEXT PRIMARY KEY, n INTEGER) WITHOUT ROWID;")
    try:
        fields = None
        total = 0
        query = opts.search.lower()
        for total, row in enumerate(source_rows(stream, opts.kind, opts.delimiter), 1):
            if not isinstance(row, dict) or not 1 <= len(row) <= 20:
                raise ValueError("invalid record")
            if fields is None:
                fields = set(row)
                for k in fields:
                    if not re.fullmatch("[A-Za-z][A-Za-z0-9_]{0,39}", k) or re.search(
                        "password|token|secret|cookie|credential|constructor|prototype|authorization", k, re.I
                    ):
                        raise ValueError("invalid header")
                if any(k and k not in fields for k in [opts.unique, opts.sort]):
                    raise ValueError("unknown column")
            if set(row) != fields or any(not isinstance(v, str) or len(v.encode("utf-16-le")) > 400
                                         or re.search(r"[\x00-\x1f]", v) for v in row.values()):
                raise ValueError("invalid public value")
            key = row[opts.unique].strip().lower() if opts.unique else None
            if opts.unique:
                db.execute("INSERT INTO keys VALUES (?,1) ON CONFLICT(k) DO UPDATE SET n=n+1", (key,))
            order = natural(row[opts.sort]) if opts.sort else None
            visible = not query or any(query in v.lower() for v in row.values())
            db.execute("INSERT INTO items VALUES(?,?,?,?,?)", (total, key, order, visible,
                       json.dumps(row, ensure_ascii=False, separators=(",", ":"))))
        if not total:
            raise ValueError("empty file")
        db.commit()
        excluded = db.execute("SELECT coalesce(sum(n),0) FROM keys WHERE k='' OR n>1").fetchone()[0]
        sql = "SELECT body FROM items "
        if opts.unique:
            sql += "JOIN keys USING(k) WHERE n=1 AND k!='' AND "
        else:
            sql += "WHERE "
        sql += "visible=1 ORDER BY " + (("s DESC," if opts.descending else "s,") if opts.sort else "") + "pos"
        kept = parts = size = count = 0
        out = None
        try:
            for (body,) in db.execute(sql):
                raw = (body + "\n").encode()
                if out is None or count == 10000 or size + len(raw) > 2 * 1024 * 1024:
                    if out:
                        out.close()
                    parts += 1
                    out = (target / f"part-{parts:08d}.jsonl").open("xb")
                    size = count = 0
                out.write(raw)
                kept += 1
                count += 1
                size += len(raw)
        finally:
            if out:
                out.close()
        return dict(total=total, excluded=excluded, kept=kept, parts=parts)
    finally:
        db.close()
        (target / "index.sqlite").unlink(missing_ok=True)


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path)
    parser.add_argument("--out", type=Path, default=Path.cwd())
    parser.add_argument("--kind", choices=["csv","tsv","jsonl","txt"])
    parser.add_argument("--unique", default="")
    parser.add_argument("--sort", default="")
    parser.add_argument("--descending", action="store_true")
    parser.add_argument("--search", default="")
    parser.add_argument("--delimiter", choices=[",",";","\t"], default=",")
    opts = parser.parse_args()
    if not opts.data:
        import resource
        resource.setrlimit(resource.RLIMIT_AS, (512 * 1024**2, 512 * 1024**2))
        with os.fdopen(3, encoding="utf-8") as config:
            settings = json.load(config)
        for key in ("unique", "sort", "search", "delimiter"):
            setattr(opts, key, settings[key])
    if opts.data:
        opts.kind = opts.data.suffix.lower()[1:]
    if opts.kind not in ("csv","tsv","jsonl","txt"):
        raise ValueError("format")
    import io
    with (opts.data.open("rb") if opts.data else sys.stdin.buffer) as raw:
        before = os.fstat(raw.fileno())
        if not stat.S_ISREG(before.st_mode):
            raise ValueError("regular files only")
        with tempfile.TemporaryDirectory(dir=opts.out, prefix=".preparing-") as work:
            stream = io.TextIOWrapper(raw, encoding="utf-8-sig", errors="strict", newline="")
            result = prepare(opts, stream, Path(work))
            after = os.fstat(raw.fileno())
            if (after.st_size, after.st_mtime_ns, after.st_ctime_ns) != (before.st_size, before.st_mtime_ns, before.st_ctime_ns):
                raise ValueError("source changed")
            if opts.data:
                destination = Path(tempfile.mkdtemp(dir=opts.out, prefix="Bowl-records-"))
                result["folder"] = destination.name
            else:
                destination = opts.out
            for part in Path(work).iterdir():
                os.link(part, destination / part.name)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
