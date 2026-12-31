# Reviewed registration batches

Use a regular, authorized website with stable, unique controls and a distinct visible receipt for every submission. The target must stay on the same document and return a separate visible line exactly matching a receipt such as `Registered [R001]`. Use synthetic public records for practice.

## Try 100 records

1. From the extracted kit, run `python3 -m http.server 8766 --bind 127.0.0.1 --directory examples/registration/site`. Open http://127.0.0.1:8766/ in Bowl.
2. Open Workflows. Import and save examples/registration/hundred.json. In its records input, load examples/registration/hundred.csv. Set Batch size to 100, inspect the calculated sample scores and choose Use 100 rows.
3. Prepare and review. Read every page of exact values and the destination. Cancel on any mismatch. No writes start until the last page is approved.
4. Watch confirmed and remaining counts in Operations. Pause at step boundaries or stop. Keep the destination visible. Compare the final page receipts with the 100 IDs in the file. The initial practice receipt 106 predates this run.
5. Export masked diagnostics after execution. The row report contains positions and outcomes without submitted values. Keep the source file separately. A successful example has 100 confirmed records.

## Map your own records

Map up to 20 distinct named controls including a unique ID column. Set a single submit button name. Choose the mapped Receipt ID column and enter the text prefix, for example Registered. Each ID must contain 1–48 ASCII letters, digits, underscores or hyphens. Bowl requires a new visible line containing only the prefix followed by a space and the ID in square brackets. A page with over one million visible text characters stops the run. A generic success message cannot establish a large batch receipt. Use a trusted destination and verify receipts independently.

Receipt batches accept the exact configured number of records, up to 100 and 32,768 JSON characters within the 64 KiB input budget. Maximum 600 ordered writes, 1,601 operations and 30 minutes including reviews and pauses. A ten-second recheck is optional. The practice workflow allows ten minutes. The local row processor still accepts 20 rows. Prepare larger datasets with a project script before importing the results. Legacy mappings retain their original smaller budgets. SDK action limits are unchanged.

## Recovery

Keep the same saved workflow, origin, browser profile and exact input. A repeat run requests confirmation before skipping completed rows. A pending row might have been submitted. Reconcile its exact receipt before confirming a skip. Cancel if unsure. There is no automatic retry. Changing the workflow ID, plan, ordering or inputs creates a separate checkpoint and can duplicate submissions. The local practice page forgets receipts on reload. A browser checkpoint cannot restore website data.

## Run the same plan from a project or CLI

Open examples/registration as a trusted Project after reviewing it. Install the kit wheel in its .venv or install the JS tarball into the project. Turn on Automation Server. Open the practice page, save hundred.json in Workflows and copy its ID. For GUI use submit.py or submit.mjs, attach hundred.csv, put the saved workflow ID alone in Arguments, choose a 600 second timeout and Run on active tab. Check the data and approve the exact action pages. From the same trusted project directory the CLI equivalents are below. Choose one for a fresh practice run.

```sh
bowl -a -s submit.py --timeout 600000 -d hundred.csv -- "$WORKFLOW_ID"
bowl -a -s submit.mjs --timeout 600000 -d hundred.csv -- "$WORKFLOW_ID"
```

Use the matching development SDK. The scripts validate synthetic scores, then save summary lines in python-batch.jsonl or node-batch.jsonl. A started line without completion requires reconciliation. Use the same saved plan and unchanged input for recovery. Changing JSON order, workflow ID or field values may create a new checkpoint. A new ID does not prevent a duplicate at the destination. Only use a fresh practice page for independent demonstrations.

## Multiple groups and mixed controls

Start the loopback server above, then open http://127.0.0.1:8766/enrol.html. Import and save examples/registration/enrol.json. Copy its saved ID. Open the registration folder as a Project and use the matching development SDK. The example uses synthetic records. Run enrol.py or enrol.mjs locally with Run File to preview. Row 2 is invalid. For an active-tab run attach enrol-data.json, then supply the saved ID and --skip-invalid on separate argument lines. Choose a ten-minute launch timeout. From that folder the CLI equivalents are below. Choose just one per test profile.

```sh
bowl -a -s enrol.py --timeout 600000 -d enrol-data.json -- "$WORKFLOW_ID" --skip-invalid
bowl -a -s enrol.mjs --timeout 600000 -d enrol-data.json -- "$WORKFLOW_ID" --skip-invalid
```

Expect a group of two, then one. Review the next pairing before continuing. Check the page for Accepted S1, Accepted S3 and Accepted S4. Check enrol-python.jsonl or enrol-node.jsonl. The latest line for each position is its status. Unresolved means the group started and completion is uncertain. Inspect Operations and reconcile website receipts. Existing reports block a new run. Preserve them and the browser profile. Do not restart under a different identity or with edited inputs to bypass checkpoints.

For your own form map 1–20 controls including a unique text ID. A native select takes the exact option label. A native checkbox takes the strings true or false. For a radio group map one option to a column of visible option names. Every permitted choice must be listed in the saved plan. Targets must remain unique, visible, enabled and stable. Use a prefix for ID-in-brackets receipts or include {id} exactly once in a visible line such as Accepted {id}. The line must be absent before submitting. Enable smaller batches only for workflows intended to process variable lengths. Recheck delays can be 100–30000 ms within the 30-minute workflow budget. Delays require a persistent receipt.

Choose --size 50 for 50 records per group. The local planners accept up to 1,000 inputs, reject duplicate IDs including their first occurrences, and may split earlier for transport limits. Each active-tab launch supports at most ten reviewed stages sharing the initial deadline. Split larger plans into separate launches with stable grouping and unique IDs. Do not assume a page reset preserves submissions. The example API does not infer business success from a click or a generic success alert.

## Uploads and reports

For a form with a visible, empty native file input, enter the optional input ID without # when creating a receipt workflow. By default a separate chooser and confirmation appear before each submission. The website may receive the file immediately. The control must reset after the preceding submission. Never store file paths in the workflow. Stop and reconcile with the site if the target changes or a transfer is uncertain. The enrolment fixture uses the ID document. Choose only synthetic practice data.

Workflows → Run history keeps bounded run summaries including batch progress across restarts. Export JSON or CSV for a finished run. Reports distinguish previous reviewed rows, confirmations, an unresolved row and records not yet started. The external command `bowl runs show UUID` includes the same positions. The profile stores counters without the submitted values. The source file and stable ordering are needed to match positions to records.

## Generated ticket numbers

Use `Ticket {id} code {receipt}` on the enrolment page to require a visible line with the row ID and a site-generated code. The code accepts 1–64 letters, digits, underscores or hyphens with optional internal marks, dots, slashes or colons. Multiple matches, a reused code within a run or a changed code during a recheck stop processing. Check the site for duplicates across separate runs. An optional `confirmationPath` such as `/confirmed` also checks the exact pathname after submission on the same document. Full page replacements still require a fresh session.

## Wide forms and dependent choices

The bulk importer supports 20 columns. Count a write for every mapped control, the submit button and any file upload. Use the smaller of 100 and 600 divided by writes per record, rounded down. A 15-field form with a document permits 35 records at a time. Data size and timeout limits may reduce this further. Review each page before any writes. For a visible native select populated by an earlier field, enable **Wait for dependent dropdown options**. The exact option must become available within five seconds. An initially disabled dropdown may become enabled. If the site replaces it, check the replacement name and value before approving the single selection. Ambiguous or cross-frame targets stop the run.

Use **Optional confirmation element ID** to check a dedicated visible region instead of the entire page. On the enrolment fixture use results and the ticket pattern above. The same document and record-specific text are still required.

## Map documents before submitting

Set the file input ID and choose **Choose files upfront by record ID**. Select exactly one regular file for each remaining row, named with its case-sensitive ID and a simple extension such as S1.pdf. Inspect the absolute paths and destination before approving. An incorrect mapping, duplicate ID, symbolic link or changed file stops the run. Keep the files in a trusted folder. The selection stays in memory for this run. Reconcile uncertain uploads with the destination before trying again.

## Optional HTTP confirmation

For an authorized form that sends exactly one same-origin Fetch or XHR POST per submission, start Network capture on that tab and set Optional POST status to the expected 2xx code. Bowl requires a completed response from the current main frame after the submission checkpoint and the matching visible receipt. Multiple eligible requests, mismatched status or missing evidence prevent confirmation. This checks metadata only. It cannot prove which endpoint handled a request. Leave this setting empty on forms that issue multiple POST requests. Do not use the local enrolment fixture for HTTP verification because it updates the page entirely in memory.

In Workflows → Run history choose Export history CSV or JSON for a combined summary of finished runs. Counts distinguish earlier reviewed positions from new confirmations. The unresolved position requires checking the destination. Export a single batch for row outcomes. The history omits submitted values and file paths.

## Correcting a record

Use Show values and Edit row to change source data in memory. Apply correction rechecks the row and unbinds the previous preview. Check filters, included records, sorting and calculated values before binding again. The local processor accepts at most 20 rows of 20 columns within 16 KiB per input or result.

For an interrupted receipt batch, use the same saved workflow and the same ordered IDs. Leave confirmed rows untouched. Correct only pending or later records. A changed confirmed prefix blocks resumption. At review, choose **Receipt verified · skip row** if the destination already accepted the pending record. Choose **Verified absent · retry row** only after checking that no submission was accepted. Cancel when uncertain. A retry still requires normal batch review. Bowl saves two small, profile-keyed index files per started receipt ID. Within the same saved workflow and origin, a different group that includes a started ID stops with `BATCH_OVERLAP`, even after a restart. Restore the original workflow, group boundaries and order. Unstarted IDs remain available. For batches from older builds, reopen the original group first to index its progress. An additional index detects renamed copies of an otherwise identical workflow on the same origin and URL path. Different profiles, modified copies, changed IDs and older unindexed groups can still miss duplicates. Always check the destination before starting a new batch.

Bowl rechecks mapped controls before sharing an attachment and before submitting a receipt row. If the page clears a value, changes a selection or reports an invalid field, check for `FIELD_CHANGED` in the run status. Inspect the form and destination before deciding how to resume. A website can still change after a check or upload files immediately. These checks cannot guarantee exactly-once delivery.

Count every mapped control (including repeated uses of a column), the submit click and any attachment when sizing batches. The editor shows the limit by write count. In the SDK pass this total as `writes_per_row` in Python or the fourth argument to `planBatches` or `streamBatches` in JavaScript. Other workflow limits still apply.

The profile retains one small checkpoint per new batch in workflow-checkpoints. Files contain keyed digests and cursor state without input values. Keep the original run store and checkpoint folder together. Older checkpoints require the original unchanged input on first resume. The history view remains limited to 200 runs. No pending record is automatically discarded.

## Larger inputs and moving a draft

Under Workflows → Data, select a public CSV, TSV, JSONL or TXT file over 2 MiB and up to 256 MiB. Bowl reads up to 1 MiB and 1,000 records at a time. Finish the current window before choosing **Load next window**. For a global operation open **Whole-file search, duplicate check and sort**. Choose columns, enter an optional case-insensitive substring and choose **Scan whole file**. The scan checks the original file, excluding blank keys and all occurrences of repeated keys before filtering. Keys are trimmed and compared in lowercase. Sorting uses stable natural text order, with an optional descending direction. Use Previous results and Next results to browse the output in groups of up to 1,000. The index allows two million records and 32 million characters of sort and duplicate keys. Cancel a scan before binding if the criteria are wrong. Edits and preparation rules below this section apply only to the visible window. Loading another window clears these edits, rules and bindings. Use the SDK streaming helpers with strictly increasing IDs when possible.

Workflow editor changes are copied automatically into one in-memory slot scoped to the current tab and document. To keep an extra snapshot, open **Move draft between windows** and choose **Share draft** before changing placement. Choose **Restore shared draft** in the other Workflows view on the same tab and document. This transfers an unsaved text copy. Select **Clear shared draft** when done. Inputs, approvals, undo history and project files are excluded. Keep using the original saved workflow for resumption.

## Recovery and reporting

A pending row carries a keyed digest. You cannot skip it as confirmed if you edited it. Restore the original values first. If the destination has no record, explicitly choose retry after verifying absence. A legacy pending row without a digest cannot be skipped. For an already accepted legacy row, reconcile externally and prepare only the untouched remainder. Never retry solely because the page lacks a receipt.

When a document is replaced, stop and reopen the saved workflow on the authorized destination. Prepare the same group with fresh review. For an unchanged pending row Bowl checks the current page for matching text and displays the result in the resume dialog. Text alone does not verify a previous POST or authorize a retry. A second matching line stops the check. Ticket codes can include letters and numbers from multiple languages and internal dots, slashes and colons. The exact shape of the surrounding line still matters.

Use **Run history → Split outcome reports** to save separate CSV files for confirmed, previously reviewed, unresolved and unstarted positions in a new folder. A failed run does not prove that a particular row was rejected. In **Data → Reconcile website receipts**, mark verified rejections and choose **Export all three reports** to save the prepared rows as confirmed, failed and unresolved JSON files. Choose a private destination.

For synthetic processing and recovery checks run `node --expose-gc tests/batch-endurance.cjs 30` in the browser checkout with dependencies installed. This exercises local files, reports and interrupted batches. It does not launch Electron.


## Explicit rejections and reviewed navigation

In a receipt mapping, enter an optional rejection line such as `Rejected {id}`. Use the exact wording shown by the site with one record ID placeholder. The check uses the same visible region as the success message. A pre-existing rejection stops the row before submission. A rejection after clicking stops processing with `SITE_REJECTED`. Review the destination before any retry. Unknown wording and timeouts remain unresolved.

Recovery checks compare column names and values regardless of column order for newly written checkpoints. Keep original column order when opening older checkpoints. Row order still matters. Cancelling a review does not claim records on a new path. Radio and checkbox values are verified in addition to their checked state before uploads and submission.

For authorized multi-page projects, call `browser.navigate_stage("/step-two", capabilities=["metadata"])` or `await browser.navigateStage("/step-two", ["metadata"])` with metadata and navigation granted on the first stage. The browser verifies the destination path, requests a separate approval and disconnects the old client. Close the new client after use. A navigation error never means a previous submission can safely be repeated.

## Prepare files larger than the in-memory index

Under **Workflows → Data → Prepare larger files on disk**, choose optional unique and sort columns, a substring and a direction. Choose a local CSV, TSV, TXT or JSONL source and a private output directory. This Linux path uses system Python 3 and SQLite. It does not use the 256 MiB, two-million-row or in-memory key limits. It retains the field validation rules. Allow space for the index, temporary sort files and results. Desktop preparation stops after one hour or if the active document changes. A forced shutdown can leave temporary data in the selected directory. Only process public practice data.

Open the numbered JSONL parts in order. Each holds at most 10,000 rows and 2 MiB. The index excludes all occurrences of duplicate keys before filtering. Disk sorting lowercases text and treats ASCII digit runs numerically. Locale-dependent punctuation and accents can sort differently from the in-memory tool. No form is submitted during preparation. The internal kit also supports this command from its root.

```sh
python3 -I bin/large_records.py --data examples/registration/hundred.csv --unique roll_number --sort score --descending --out .
```

Bowl checks mapped controls for explicit ARIA invalid states and browser custom validity errors even without a rejection template. If POST verification is enabled, a matching HTTP 4xx response stops the batch. Treat these signals as reasons to check the destination. They never authorize a retry. Keep using a rejection template for site-specific text without structured error signals.
