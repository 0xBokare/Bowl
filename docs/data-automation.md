# From Excel to Website Automation with Bowl

These exercises are for the Linux x64 data automation development build. Use synthetic data. The included practice form stores records only in the current document. Reloading clears its receipts.

## Install the internal kit

Extract the Actions artifact and then Bowl-Core-Automation-Kali-x64.zip into a new private folder. Start in the directory containing REVISIONS. Use Linux x64, Node 22 or later, npm, Python 3.10 or later, venv and the normal desktop sandbox. Package installation needs a network connection or a local dependency cache. The kit includes students.xlsx. When using source, generate it once with fixtures.py after installing the example requirements.

```sh
umask 077
sha256sum -c SHA256SUMS
cat REVISIONS
export BOWL_SOURCE="$PWD"
export BOWL_APPIMAGE="$PWD/Bowl.AppImage"
chmod u+x "$BOWL_APPIMAGE" bin/bowl
cd examples/data-automation
python3 -m venv .venv
.venv/bin/python -m pip install "$BOWL_SOURCE"/sdk/*.whl -r requirements.txt
npm init -y
npm install --ignore-scripts "$BOWL_SOURCE"/sdk/*.tgz
export PATH="$PWD/node_modules/.bin:$BOWL_SOURCE/bin:$PATH"
bowl doctor
bowl --profile practice open http://127.0.0.1:8766/ &
```

Use a fresh practice profile. In a second terminal, from the kit root, run the following before loading the form. Never serve a project containing credentials, reports or journals.

```sh
python3 -m http.server 8766 --bind 127.0.0.1 --directory examples/registration/site
```

## Prepare and inspect

Run from examples/data-automation. All data commands below are offline. They do not request a pairing code.

```sh
bowl data inspect students.xlsx
bowl data preview students.xlsx marks.csv attendance.json --plan rules.json --limit 2
bowl data transform students.xlsx marks.csv attendance.json --plan rules.json --output eligible.json
bowl data export students.xlsx marks.csv attendance.json --plan rules.json --rejected --format csv --output rejected.csv
.venv/bin/python process.py
node process.mjs
```

Supply three distinct source files. Each mark can have up to six decimal places. The shared plan compares the unrounded total against 120 out of 300. The displayed percentage can round up to 40.00 even when the actual score falls short. Use the result column for eligibility. Both CSV exports retain their headers when no records qualify.

Both scripts create private prepared- folders. Python invokes the project-local bowl-session executable for shared calculations. Node imports @bowl/sdk/records and @bowl/sdk/workbook. The worksheet has seven students. ID 0001 scores 225/300 (75.00%) and 0002 scores 246/300 (82.00%). Both meet the attendance threshold. Inspect failed.json for ten source-row exceptions, including duplicates and unmatched keys. A source exception is not a failed website submission. Summary counts and eligible rows should match. class.csv adapts the two accepted records for the practice form with synthetic dates and addresses.

## Automation Studio

1. Open the practice form, then Workflows. Import workflow.json and inspect the bounded roster lookup steps. Use the records runtime input. This example uses roll_number for the existing student lookup.
2. Expand Data and then Join, calculate and export. Select students.xlsx, marks.csv and attendance.json together. Load rules.json using Load plan. Inspect each source tab, rejected rows and groups. Preview values only when safe.
3. Check the percentage, IDs and row counts. Export the output to a fresh preview.csv before mapping. Use prepared output. The original files are unchanged. Select one or two records in the batch controls and bind them using Use rows. The serialized input must fit 512 characters.
4. For the practice form open Map records to form fields and refresh. Map roll_number to Roster number. Enter Register from roster as the button name and Registration confirmed as the new confirmation text. Preview the first record, create and save the draft. Re-import the exported prepared CSV and bind the two records. Review the exact writes. A single record may instead be mapped without a submission step.
5. For the included lookup workflow, review the exact origin, fields, action count and delay before approving. Check the receipt for each number. The generic success label in this practice workflow is specific to the form clearing it on input. Use the per-record script checks below for stronger verification.

6. Open Data and load that exact preview.csv. Under Reconcile website receipts choose roll_number. Compare each row to the destination. Mark 101 and 102 confirmed only after seeing both matching receipts. Export confirmed to confirmed.json and failed to failed.json. Expect two confirmed and an empty list of failures for the clean practice run. Export unresolved separately if any result is uncertain. Save before leaving the tool.

These JSON reports contain the original prepared values. Use a private destination. Decisions are manual, never trigger retries and reset on data or identifier changes. Reconcile up to 100 rows, displayed 20 per page. A failed submission requires an explicit rejection. The rejected view contains preparation issues only.

## Submit with Python or JavaScript

Start with a fresh practice form for each independent rehearsal. From examples/data-automation, copy the reviewed example files once into a fresh project. Choose one prepared directory from the previous step.

```sh
cp -n ../college/college.py ../college/college.mjs .
cp -n mapping.json form.json
ls -d prepared-*
```

In Project, open and trust only the reviewed example folder. Enable Automation Server. Select college.py with .venv/bin/python or college.mjs with Node, then choose the prepared class.csv. Use Run File for a preview. Use Run on active tab with --submit on its own argument line for the local exercise. From the same project terminal, the equivalent command is below. Replace DIR with the actual folder name. Run one language per exercise.

```sh
bowl --profile practice -a -s college.py -d DIR/class.csv -- --submit
# Alternative in an independent practice project
bowl --profile practice -a -s college.mjs -d DIR/class.csv -- --submit
```

The example checks the page title and origin, scans controls, fills the approved form and waits for Registered [101] and Registered [102]. The ten-second interval is inside the existing action budget. The browser may prompt for authorization. An existing receipt or journal blocks replay. Do not clear journals to force a retry.

**Recovery exercise.** Stop after confirmation of 101 during the delay. Confirm that submission-1.csv ends with confirmed and that 102 has no journal or receipt. Only then use --submit --start 2 with unchanged input, mapping and directory. A started-only journal, navigation, loss of connection, inconsistent history or conflicting receipt requires manual reconciliation. A file hash is not proof of acceptance. For these synthetic tests the form is ephemeral, so keep the page open.

# From Website to Excel with Bowl

From examples/data-automation, serve only the public practice table in another terminal. On Linux, use a fresh temporary folder.

```sh
site=$(mktemp -d)
cp table.html "$site/"
python3 -m http.server 8767 --bind 127.0.0.1 --directory "$site"
```

Open http://127.0.0.1:8767/table.html in the practice profile. Review website.py and run it on the active tab with the project virtual environment, or use `bowl --profile practice -a -s website.py`. Approve metadata and extraction. The script checks the exact synthetic inventory, writes and reopens inventory.xlsx, stores two rows in SQLite and exports restock.json for quantities of at least ten. Only Pen should appear there. Stop both servers with Ctrl+C when finished.

## Physical acceptance checklist

- Verify checksums and both revisions. Confirm a normal sandboxed launch and separate practice profile on Kali x64.
- Check picker file order, Unicode and spaces, and confirm that replacing a file clears arguments. Review the interpreter and all requested paths.
- Compare the two prepared JSON rows, all exceptions and exported CSV. Verify an existing destination remains intact.
- Confirm both receipts, try Stop during the delay, verify recovery and revoke access. Close the tab and confirm access cannot carry over.
- Check the Excel and SQLite outputs. Run `.venv/bin/python invoice.py` for a separate 100,000-line TSV exercise. Expect 3,375,000.00 after discount.
- Record memory, responsiveness and any errors without including private data. Do not disable sandboxing.

The second table in table.html is a controlled five-row catalog. The script verifies the expected columns and row count, selects in-stock electronics priced below 5000 and writes products.csv, products.xlsx, products.json and summary.json inside the new inventory folder. Check IDs 0001 and 0005 and total 1798.50. The script rejects an unexpected catalog. It makes no completeness claim for arbitrary sites. To check PDF reading, print the synthetic catalog to practice.pdf in the project folder and pass --check-practice-pdf to website.py with the example requirements installed.
