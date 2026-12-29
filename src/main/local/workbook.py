"""Decode public, flat tabular XLSX data. No formulas, relationships or live links are evaluated."""
import io
import json
import re
import resource
import sys
import zipfile
from xml.etree import ElementTree as ET

resource.setrlimit(resource.RLIMIT_AS, (192 << 20, 192 << 20))
resource.setrlimit(resource.RLIMIT_CPU, (4, 4))


def require(ok):
    if not ok:
        raise ValueError("Invalid or unsupported workbook")


def parse(data):
    require(0 < len(data) <= 2 << 20)
    with zipfile.ZipFile(io.BytesIO(data)) as book:
        files = book.infolist()
        require(0 < len(files) <= 256 and sum(f.file_size for f in files) <= 16 << 20)
        names = set()
        for f in files:
            require(f.filename not in names and f.compress_type in (0, 8))
            require(not f.flag_bits & 1 and not re.search(r"vbaProject|externalLinks|embeddings|activeX", f.filename, re.I))
            names.add(f.filename)

        def xml(name):
            raw = book.read(name).decode("utf-8-sig")
            require("<!" not in raw and "\0" not in raw)
            return ET.fromstring(raw)

        sheets = xml("xl/workbook.xml").findall("{*}sheets/{*}sheet")
        require(len(sheets) == 1 and sheets[0].get("state", "visible") == "visible")
        relation = next(v for k, v in sheets[0].attrib.items() if k.endswith("}id"))
        targets = [r.get("Target") for r in xml("xl/_rels/workbook.xml.rels")
                   if r.get("Id") == relation and r.get("TargetMode", "Internal") == "Internal"]
        require(len(targets) == 1 and re.fullmatch(r"(?:/xl/)?worksheets/sheet[0-9]+\.xml", targets[0]))
        name = targets[0].removeprefix("/xl/")
        root = xml("xl/" + name)
        require(root.find(".//{*}f") is None and root.find("{*}mergeCells") is None)
        require(all(c.get("hidden", "0") in ("0", "false") for c in root.findall(".//{*}col")))

        def string(el):
            return "".join(t.text or "" for t in el.findall(".//{*}t"))

        strings = [string(s) for s in xml("xl/sharedStrings.xml")] if "xl/sharedStrings.xml" in names else []
        rows = []
        for r in root.findall("{*}sheetData/{*}row"):
            require(r.get("hidden", "0") in ("0", "false") and len(rows) <= 10000)
            values = {}
            for cell in r.findall("{*}c"):
                pos = re.fullmatch(r"([A-J])([1-9][0-9]{0,6})", cell.get("r", ""))
                require(pos and pos[2] == r.get("r") and pos[1] not in values)
                kind = cell.get("t", "n")
                require(kind in ("s", "n", "inlineStr", "str", "b", "d"))
                v = cell.findtext("{*}v", "")
                if kind == "s":
                    require(v.isdigit() and int(v) < len(strings))
                    v = strings[int(v)]
                if kind == "inlineStr":
                    v = string(cell)
                require(len(v) <= 200)
                values[pos[1]] = v
            if not any(values.values()):
                continue
            if not rows:
                columns = "ABCDEFGHIJ"[:len(values)]
                require(sorted(values) == list(columns))
            require(all(k in columns for k in values))
            rows.append([values.get(k, "") for k in columns])
        require(len(rows) > 1 and len(set(rows[0])) == len(rows[0]))
        require(all(re.fullmatch("[A-Za-z][A-Za-z0-9_]{0,39}", k) and not re.search(
            "password|token|secret|cookie|credential|constructor|prototype|authorization", k, re.I) for k in rows[0]))
        result = json.dumps([dict(zip(rows[0], r)) for r in rows[1:]], ensure_ascii=False).encode()
        require(len(result) <= 4 << 20)
        return result


if __name__ == "__main__":
    try:
        sys.stdout.buffer.write(parse(sys.stdin.buffer.read((2 << 20) + 1)))
    except Exception:
        sys.exit("Use a single visible worksheet with plain values and unique public headers")
