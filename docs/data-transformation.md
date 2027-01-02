# Data preparation reference

Use Studio’s Join, calculate and export panel or the offline SDK CLI. Start with [rules.json](../examples/data-automation/rules.json) and the [tutorial](data-automation.md). This recipe has version 1, independent of the workflow format. It contains no execution grant. Review plans before sharing them because filter constants can contain data.

| Input or output | Studio | bowl-session data | Local scripts |
| --- | --- | --- | --- |
| CSV, TSV | Read and write | Read and write | Parser of choice |
| JSON string rows, JSONL | Read and write | Read and write | Native libraries |
| TXT | One line per row, one output column | Same | User-defined |
| XLSX | Flat read and write | Flat read and write | Python openpyxl or a workbook library |
| SQLite, Parquet, PDF, XML, DOCX, images | Script only | Script only | Install a suitable parser in the project |

Each structured source supports up to 2 MiB, 10,000 rows, ten public columns and 200 characters per cell. Use uniform string-valued objects, including numeric text. Store identifiers as text, especially in Excel. Reject hidden, merged, formula or multi-sheet workbooks. The reader calls /usr/bin/python3 with bounded resources. Exported delimited values beginning with spreadsheet formula markers receive a protective apostrophe. For exact values use JSON. Browser-managed exports require a new filename, are staged in the target directory and limited to 4 MiB.

## CLI reference

JSON records and plans must have unique object keys, including escaped spellings of the same key. Give each single-value CLI option only once. Script inputs can still use repeated `-d` arguments.

Run `bowl-session data --help`. With the matching bin directory on PATH, `bowl data` delegates to the same command. Supply one to four ordered source paths. Use - once for CSV stdin. Provide a local recipe with --plan. The primary source defines row order before sorting.

- inspect reports counts and columns. validate returns 1 when any row is rejected, including intentional filters. Input and syntax errors return 2.
- preview defaults to ten rows. filter, transform and export use the same preparation pipeline. Use --limit N, --rejected, --format json|jsonl|csv|tsv|txt|xlsx or --output NEW_FILE. The default is JSON on stdout. Counts go to stderr. Check truncated before using a subset.
- --dry-run returns metadata only. It cannot write a file. Browser discovery and workflow calls are separate and require pairing.

## Plan order

1. Set key for multi-source joins. The key must exist in every table. Outer whitespace is removed for key comparison. Every key must appear exactly once in each source. Duplicate, missing and unmatched keys are reported with one-based source and row indices. Rename overlapping non-key columns before joining.
2. calculate takes up to twelve ordered operations. Choose as, op and fields in operand order. Optionally append a constant. Use sum, abs, subtract, multiply, divide, average, min, max, count, percentage, round or days (ISO date subtraction). Text operations include trim, lower, upper, combine, default, split (zero-based highIndex) and replace (constant to yes). To create a renamed copy use combine with one field and omit the old name from columns. if uses when with yes and no string values.
3. Decimal inputs accept a sign, up to 24 integer digits and six fractional digits. Division by zero and malformed numbers reject that row. Integer arithmetic rounds half away from zero. digits sets zero to six places, default two. Each calculated value is stored as the displayed string. Subsequent operations consume that rounded value. Use decimal.Decimal or equivalent for other precision requirements.
4. filters takes up to sixteen comparisons with field, op, value and optional high. Use match all or any. Exact eq and ne preserve leading zeros. Numeric gt, ge, lt, le and inclusive between use decimal comparison. Other operators are contains, starts, ends, in (comma-separated exact values), empty and present. Every condition is checked. A bad numeric field rejects the row even under any.
5. unique keeps the first eligible trimmed key. sort compares decimal columns numerically with exact precision. Mixed columns use natural English text order. Both support descending order. Use start (one-based), limit and stride to take a range or regular sample. group counts selected rows per value. columns chooses and orders up to ten output fields. Reopen the plan against the same ordered sources for repeatability.

## Capability boundaries

| Operation | Studio / Project | CLI | Python | JS / TS |
| --- | --- | --- | --- | --- |
| Mixed files | Picker up to 100 | Repeat -d | argparse + named_inputs | parseArgs + namedInputs |
| Join and calculation | Plan builder | data transform | Invoke installed CLI or use libraries | @bowl/sdk/records |
| Discovery | Inspector and field refresh | inspect, find | Authorized browser | Authorized browser |
| Mapping | Single-row draft, step editor | Run saved workflow | Script locators | Script locators |
| Execution control | Review and stop | Session commands or interrupt | Session lifecycle | Promises and disconnect |
| Reports | Selected view | File or stdout | Python I/O | Node I/O |

No new native PDF, XML, database or Parquet adapter is included. Libraries provide richer support without expanding privileged parsers. Dataset preview pages hold 50 rows. Preparation is synchronous within bounded source sizes. For larger jobs stream in local scripts and bind a small reviewed subset.

Use `join: "left"` with a shared key to retain primary rows lacking secondary matches. Secondary values become empty strings. Missing primary keys and duplicate keys are still rejected. The default is inner. Check primary counts separately from rejected source rows. Use the same header spelling across files. Group current filters to nest one level of AND or OR within the outer match. Up to eight groups and 32 total comparisons are accepted. Declare dependencies in order. A forward reference, self-reference or cyclic dependency fails validation.

Select XLSX in Export view or use `--format xlsx --output selected.xlsx`. Cells are literal strings. The isolated helper reads back the generated single-sheet file. The reader's size and flat-data rules also apply to output. Entirely blank rows cannot be round-tripped. Use JSON for such datasets.
