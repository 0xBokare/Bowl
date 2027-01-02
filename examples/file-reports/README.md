# Filter page text and write two files

Follow the [development setup](../../docs/script-runner.md) for the matching SDK. Copy the four example files to your private project root. Use the project root as the working directory. Run `python3 make-input.py` once or select it and click **Run File**. It creates minimum.txt.gz containing the number 2. Edit terms.json to choose the words to count.

Open a public page such as https://www.python.org/ in Bowl. Enable the Automation Server and trust the project after checking its contents.

## Project

Select report.py with your project’s .venv/bin/python or report.mjs with Node. Click **Choose data**, select terms.json and minimum.txt.gz together and click **Run on active tab**. Check the origin and approve the requested read access. **Run File** alone has no browser connection.

## Linux terminal

With the same project open, run either command from its root.

```sh
bowl -a -s report.py -d terms.json -d minimum.txt.gz
bowl -a -s report.mjs --data terms.json --data minimum.txt.gz
```

Each run creates a private report- directory. Open counts.csv or run `gzip -dc report-XXXXX/summary.json.gz` with the actual folder name from Output. Both files contain counts for matching terms. JSON also includes their sum. Counts use case-sensitive, non-overlapping substrings in the bounded text returned by the SDK. An empty CSV body means no term reached the threshold. The script does not save the original page.

## Adapt the script

Use `from bowl_sdk import Browser` or `import { Browser } from "@bowl/sdk"` for page access. Use Python or Node libraries for file I/O. Install any additional trusted dependencies in the interpreter environment or project where the script runs. For example, Python can use openpyxl for workbooks and sqlite3 for databases. Node can use a workbook package or node:fs for bytes. Formats depend on the parser you choose. No extra parser packages are required for this example.

Bowl passes paths without opening files in the text editor. Local scripts run with your user account’s file and network permissions. File selection is a convenience, not a sandbox. Run only trusted code. Check inputs and destinations before processing private data. Use synthetic examples on public websites.
