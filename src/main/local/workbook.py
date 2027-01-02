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
                pos = re.fullmatch(r"([A-T])([1-9][0-9]{0,6})", cell.get("r", ""))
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
                columns = "ABCDEFGHIJKLMNOPQRST"[:len(values)]
                require(sorted(values) == list(columns))
            require(all(k in columns for k in values))
            rows.append([values.get(k, "") for k in columns])
        require(len(rows) > 1 and len(set(rows[0])) == len(rows[0]))
        require(all(re.fullmatch("[A-Za-z][A-Za-z0-9_]{0,39}", k) and not re.search(
            "password|token|secret|cookie|credential|constructor|prototype|authorization", k, re.I) for k in rows[0]))
        result = json.dumps([dict(zip(rows[0], r)) for r in rows[1:]], ensure_ascii=False).encode()
        require(len(result) <= 4 << 20)
        return result


def write_book(raw):
    from xml.sax.saxutils import escape
    require(len(raw) <= 4194304)
    rows = json.loads(raw)
    require(isinstance(rows, list) and 1 <= len(rows) <= 10000)
    keys = list(rows[0])
    require(1 <= len(keys) <= 20)
    ns = "http://schemas.openxmlformats.org/"
    doc = ns + "officeDocument/2006/relationships"
    main = ns + "spreadsheetml/2006/main"
    def relation(kind, target):
        return f'<Relationships xmlns="{ns}package/2006/relationships"><Relationship Id="rId1" Type="{doc}/{kind}" Target="{target}"/></Relationships>'
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", f'<Types xmlns="{ns}package/2006/content-types">'
                   '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                   '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
                   '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
        z.writestr("_rels/.rels", relation("officeDocument", "xl/workbook.xml"))
        z.writestr("xl/workbook.xml", f'<workbook xmlns="{main}" xmlns:r="{doc}"><sheets><sheet name="Results" sheetId="1" r:id="rId1"/></sheets></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels", relation("worksheet", "worksheets/sheet1.xml"))
        with z.open("xl/worksheets/sheet1.xml", "w") as sheet:
            sheet.write(f'<worksheet xmlns="{main}"><sheetData>'.encode())
            for n, row in enumerate([dict(zip(keys, keys)), *rows], 1):
                require(isinstance(row, dict) and row.keys() == rows[0].keys())
                cells = []
                for j, key in enumerate(keys):
                    v = row[key]
                    require(isinstance(v, str) and len(v) <= 200 and not re.search(r"[\x00-\x1f]", v))
                    cells.append(f'<c r="{chr(65+j)}{n}" t="inlineStr"><is><t xml:space="preserve">{escape(v)}</t></is></c>')
                sheet.write((f'<row r="{n}">' + ''.join(cells) + '</row>').encode())
            sheet.write(b'</sheetData></worksheet>')
    result = buf.getvalue()
    require(json.loads(parse(result)) == rows)
    return result


if __name__ == "__main__":
    try:
        if sys.argv[1:] == ["write"]:
            sys.stdout.buffer.write(write_book(sys.stdin.buffer.read(4194305)))
        else:
            sys.stdout.buffer.write(parse(sys.stdin.buffer.read((2 << 20) + 1)))
    except Exception:
        sys.exit("Use a single visible worksheet with plain values and unique public headers")
