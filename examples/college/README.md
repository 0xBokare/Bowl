# From spreadsheet to a reviewed form

Use a disposable project and synthetic student records first. The shipped form.json points to an invalid host. It cannot send records to a college until you supply the correct mapping. Obtain permission for the portal and keep real records out of Git, shared workspaces, public test sites and screen recordings.

## Preview without a website

1. Complete the [Linux setup](../../docs/script-runner.md) with the matching browser and SDK. Copy class.csv, form.json, college.py and college.mjs into your private project root. Keep the project directory accessible only to your account.
2. Open **Project** in the docked workspace. Review the source before trusting the folder. Select college.py with the absolute .venv/bin/python interpreter or college.mjs with Node.
3. Click **Choose data** and select class.csv inside the project. The button supplies an absolute path after --data. Changing the active file clears this selection. Keep the working directory at the project root.
4. Leave Arguments empty and click **Run File**. Output shows the first 20 results. Open grades.csv in Project for all results. The script creates a private CSV with record number, percentage and result. It refuses to overwrite an existing report. Move the report to a private archive before repeating the preview.

For the same preview in the operating system terminal, run one of these in the project root.

```sh
.venv/bin/python college.py --data "$PWD/class.csv"
node college.mjs --data "$PWD/class.csv"
```

Use UTF-8 CSV with the sample headers in order. The examples accept up to 10,000 records within 1 MiB. A record represents one unique roll number. Use ISO dates such as 2005-04-17 and nonnegative marks with up to six fractional digits. Attach exactly one CSV per run. Repeated --data arguments are rejected. The example uses earned marks divided by maximum marks, rounds percentages to two decimals and applies a 40% cutoff before rounding. Both passing and failing students are included. Adjust your institution’s rules in the script before submitting.

## Identify the controls

Open the authorized page in a regular tab. Use **Scripts → Field script → Find fields** to see supported control names. Use Inspector for DOM details, links and tables. Use Datasets for a reviewed export of a captured dataset.

For an external terminal enable the automation server, set BOWL_SOCKET and BOWL_INSTANCE from Settings and use the matching installed bowl-session CLI on PATH. Each read below requires its own pairing. Protect these files.

```sh
bowl inspect fields --output fields.json
bowl find 'input'
bowl inspect links
bowl extract links --output links.json
bowl extract tables --output tables.json
```

The first command filters the first 100 scanned elements. Check possiblyTruncated, more and truncated before relying on results. Never save temporary element references as a mapping.

## Configure the specific portal

Edit form.json. Set origin to the exact scheme, hostname and optional port, without a path. Set title to the exact page title. In fields, map CSV column names or calculated percentage and result to unique, visible, editable text controls. Keep roll. Map only required values. Set button to the submit button’s accessible name. Set receipt to unique visible success text including {roll} with a closing delimiter, such as Registered [{roll}]. Generic success banners are insufficient.

The template assumes a single document with a blank or reset form after each success. Check the exact course and page manually, especially when several forms share an origin and title. Native date pickers, custom selectors, multi-page forms and redirects need portal-specific code. Never automate login or supply credentials in the file.

## Submit one approved batch

Verify the mapped portal with a synthetic row on an authorized staging page first. Review the CSV again if it changed. Select **Choose data**, enter --submit under **Run options → Arguments**, then **Run on active tab**. Inspect the dataset path, destination and access requests. The terminal equivalents are

```sh
bowl -a -s college.py -d "$PWD/class.csv" -- --submit
bowl -a -s college.mjs -d "$PWD/class.csv" -- --submit
```

Choose one implementation per batch. Approval is limited to 12 mutations. Each field costs one and Submit costs one. Seven fields allow one record, five allow two. Each confirmed record within a batch is followed by a ten-second wait before the next. A continuation using --start above 1 waits ten seconds before processing. Review the receipts. Continue only from the next verified record number. For example, after record 1 use --submit, --start and 2 on three separate argument lines or append --start 2 after --submit in the terminal.

Each submission-N.csv in the project records started before the first edit and confirmed after a matching visible receipt. These files are shared between languages. Keep the file order and working directory fixed. A pre-existing receipt or journal stops execution. If you see only started, a timeout, a duplicate or navigation, check the portal independently before any further action. Never assume a missing confirmation means a failed submission. Do not delete journals to force retries. Use a new private project for another roster.

### Attempt markers

Before editing the form, Bowl’s example creates a private college-attempt-N.sha256 file containing the row position and batch fingerprint. Keep it beside submission-N.csv and any reconciliation file. Python and JavaScript use the same format. Either file missing from a pair blocks execution, even for the last row. Legacy journals without markers need independent review. Do not manufacture markers. Start a new project containing only records independently verified as outstanding.

A successful confirmation requires a complete result with exactly one visible candidate and the exact expected message. A cancellation alongside a success blocks confirmation and reconciliation. The search uses a partial roll match, so overlapping IDs can also stop a run. Review the portal in those cases.

### Continuing a batch

Both scripts check the entire sequence of journals before connecting. Each journal includes a SHA-256 fingerprint of the exact CSV and form.json bytes. A missing, skipped, incomplete or older journal, a reordered roster or even a change in line endings blocks continuation. Preserve the original files and journals together in a private folder. The fingerprint detects mismatches, it cannot prove a portal accepted anything. Reconcile interrupted or legacy batches against the portal before preparing a separate roster of independently verified outstanding records.

In the GUI, choose the data file before entering arguments. Selecting or removing a file clears the arguments, including --submit and --start.

## Exact confirmation in updated examples

The Python and JavaScript examples request read-only DOM access to verify the receipt after the text wait. Set `receiptSelector` in form.json to the site's receipt element, such as `#result`, or a container and direct child tag such as `#receipts>li` (default). Use a short success message with one direct text node, a delimited roll number and no nested markup. Check the selector on a synthetic record first. A generic banner or a rejection containing the expected text cannot confirm a row. Incomplete searches, duplicate matches and hidden or changed receipts leave the journal unconfirmed. Verify the portal independently before continuing. Do not carry old confirmations into a new batch without checking them.

## Check progress and continue

Run either command in the original working directory. This checks local journals offline without submitting data or overwriting grades.csv.

```sh
.venv/bin/python college.py --data class.csv --audit
node college.mjs --data class.csv --audit
```

After comparing the journal with the portal, use **Run on active tab** with `--submit` and `--resume` on separate argument lines to continue one reviewed group. For the CLI pass both after the argument separator, for example `bowl -a -s college.py -d class.csv -- --submit --resume`. The original mapping and file must match. Missing, changed, incomplete or conflicting journals block continuation. A fully confirmed roster exits without connecting. Offline checks detect a missing journal when its attempt marker survives. They cannot verify the website or recover deleted history. Never delete a journal to retry. Use [reviewed batches](../../docs/batch-processing.md) for larger groups.


### CSV consistency

Use one record per line. Remove blank rows. Quote fields containing commas and double any literal quotation marks within a quoted field. Both examples accept printable Unicode names, including Marathi, with a limit of 200 UTF-16 code units per field. Use ordinary spaces. Nonbreaking spaces and Unicode line or paragraph separators fail validation. The date-of-birth check uses the current UTC day in both runtimes.

### Verify an interrupted row without submitting it again

Stop the original run. Check the original portal and local history before proceeding. Only the last started row can be reconciled. For example, if record 2 has a started entry and its receipt is still visible, run one of these commands in the original working directory.

```sh
bowl -a -s college.py -d class.csv -- --reconcile 2
bowl -a -s college.mjs -d class.csv -- --reconcile 2
```

In Project, attach class.csv and enter --reconcile and 2 on separate argument lines. Choose **Run on active tab**. Use the one-based CSV record position, excluding the header. The script requests metadata and read-only DOM access. It checks the original origin, title, roster fingerprint, prior journals and exact visible receipt. It creates reconciliation-2.csv alongside the unchanged submission-2.csv. Preserve both files. Run --audit and check the destination before choosing --submit --resume in a separate run.

An exact receipt identifies a roll number only. If the portal reuses numbers, the original document changed, or the displayed data conflicts with the intended record, stop and verify independently. Never infer that a missing receipt means a failed write.
