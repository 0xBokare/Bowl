# Reusable Bowl projects

Open one example directory as the project root. Inspect its files before trusting it. Scripts have your operating system account's file and network permissions. Save all modified tabs before running. Use Output to watch progress or stop a running script. A stop cannot undo a request already sent.

## Build a script from the page

1. On a normal page, dock Toolbox and open Project. Open a folder, review it and trust it. Create main.py or main.mjs. Add helpers and input files using Create or your file manager. Double-click text files to edit them.
2. Open **Insert page fields** and choose **Find fields**. Filter by name. Click just the action you want. On an empty editor this inserts the SDK connection, origin check and one action. On existing code, put the cursor on an indented blank line with page in scope. In JavaScript use an async function. Undo with Ctrl+Z.
3. Edit EDIT_ME before running. Inside a loop with a row variable, put name in **Record column** before selecting fill to generate a lookup using row["name"]. Use a different column for each action. Choose a button separately when supported. Inspect generated code, especially before adding a click. Nothing runs when you insert it.
4. Use **Choose data** to attach up to 100 files as repeated --data arguments. Use imports and normal file APIs for folders and larger collections. Choose Edit file beside a text attachment to open it. Focus editor hides the file tree, and Show files restores it. Switching editor tabs retains the attachments and arguments per file while Project stays mounted. Choosing new inputs clears arguments. Recheck all settings after changing tools. Binary files need a parser or external editor.
5. Run File starts a local program. Run on active tab needs the automation server, SDK installation, a valid target and review. Quick Field script remains limited. The Project picker shows supported, unique, visible, enabled, non-sensitive main-document controls. SDK interactions still resolve each locator and may reject it.

## Pets • Python

From pets, create a virtual environment and install the Bowl wheel there. Serve only the practice HTML in a separate terminal.

```sh
python3 -m http.server 8768 --bind 127.0.0.1 --directory site
```

Open http://127.0.0.1:8768/ in Bowl. In Project open pets, inspect helpers.py and pets.txt, then open main.py. Choose the .venv interpreter and attach pets.txt. Run File previews ages. Turn on Automation Server in Toolbox preferences. Enter --submit on its own line in Run options. Choose Run on active tab. Watch the page and Output. The equivalent external command from pets is below.

```sh
bowl -a -s main.py --interpreter "$PWD/.venv/bin/python" -d pets.txt -- --submit
```

The example is restricted to the two synthetic IDs and the loopback practice page. It calculates completed years as of today and uses March 1 for a leap-day birthday in non-leap years. The script reads each new receipt before writing a confirmed record. Inspect receipt-P01.jsonl and receipt-P02.jsonl. A started-only journal blocks further submissions. Never remove a journal to force a retry. Rehearse again in a fresh copy on a fresh practice page. Different websites require their own fields, rules and receipts.

### Recover an interrupted practice run

Use the same working directory, port, input and practice tab. The journal fingerprint covers the origin, ordered records and calculated ages. Earlier journal versions, changed data and damaged logs require manual review. Check the destination before reusing any earlier confirmations.

1. Run `python3 main.py --audit` offline. An unresolved record returns a nonzero exit code. Pending means neither file was found. Keep each private pet-attempt-ID.sha256 marker alongside its receipt-ID.jsonl journal. A missing half of a pair or a gap in the submitted sequence blocks continuation. If both files are lost, verify the original destination independently. Earlier journals with no markers require manual review.
2. Verify the original receipt in the practice tab. For an interrupted P01, run `bowl -a -s main.py --interpreter "$PWD/.venv/bin/python" -d pets.txt -- --reconcile P01`. This requests read-only browser access and updates the local journal only for one exact visible receipt under `#receipts`. A missing, conflicting or incomplete result stays unresolved.
3. Check the audit again. Use `--submit --resume` to skip confirmed rows and submit pending rows. In Project, put each argument on a separate line. A fully confirmed run exits without pairing.

The local practice site keeps receipts in memory. If the original page is gone, stop and check independently. A reopened page cannot prove the earlier outcome.

## Articles • JavaScript

Open articles as the root with Node 22 or later. Edit main.mjs, prepare.mjs and the Markdown files under articles/. Run File with no arguments to preview. The external equivalent is node main.mjs. Choose 1–100 regular UTF-8 .md files with simple, unique, zero-padded filenames, up to 256 KiB each. Put the title on line one and the article below it.

Publication requires an API you control or have permission to use. Adapt authentication, the request and confirmation checks to its documentation. This example sends JSON containing title and body, with the content hash as Idempotency-Key. Only HTTP 200 or 201 with an X-Article-Id header matching the allowed ID format counts as confirmed. No redirects or automatic retries. Confirm the API supports idempotency. A duplicate article can have the same hash. Do not put credentials in arguments or URLs.

For a compatible endpoint, set the **Run File** timeout to 7800 seconds for a two-hour window. Put each of these arguments on a separate line after reviewing the target.

```text
--publish
https://your-site.example/articles
--run
edition01
--minutes
120
```

Replace the example address. The first post starts immediately. With 100 files there are 72 seconds between planned starts. Requests are sequential, catch-up is bounded to 90% of the interval and the script stops starting requests at the deadline. The local machine and Bowl must stay running. Check edition01.jsonl. A new run name creates a new journal and does not deduplicate across runs.

The three-hour local limit does not extend browser grants. Active-tab projects default to five minutes and can request up to 7,800 seconds with the matching SDK. The same document must stay active. All 128 requests and 12 mutations count across the session. A website with only a web form needs smaller reviewed batches.

## Optional verification files

Start Network capture in Toolbox on the practice tab before pairing. Use a fresh pets project and add --evidence on another line below --submit. After confirming both records the script requests three separate exports. Review each within 20 seconds. Inspect practice.html.txt, practice.png and practice.json. The static practice page makes no API calls by itself, so an empty status list is expected. Stop capture in Network. If an export fails after submission, keep the receipts and do not repeat the submissions.

Use page.evidence("png") in Python or await page.evidence("png") in JavaScript with extract access. Decode data as base64 for PNG. Treat html as untrusted text. Parse responses as JSON. Check incomplete. Snapshots may contain private visible content. Store them only where appropriate. No request bodies, response bodies, headers or raw executable page source are exported.

Use **Save all** to save edited project tabs in sequence. A conflict stops the operation. Previously saved files stay saved. The open-file selector displays complete project-relative paths and marks unsaved files. For larger visible form runs, prepare a CSV with your project and follow docs/batch-processing.md in the testing kit.

## Resume a publication

Keep the JSONL journal and every `<run>.attempt-<number>.sha256` file together. The example hashes the actual JSON payload, so equivalent Markdown line endings share an idempotency key. Require server-side idempotency for reliable recovery. Missing state cannot be reconstructed locally. Journals from the earlier raw-file hash format require manual reconciliation. Never switch run names or delete history to force a retry.

Verify the journal against the target first. To continue a clean confirmed prefix, supply the same arguments plus --resume. Bowl compares the destination, filenames, order and content hashes. It skips completed pairs and stops on an uncertain outcome. The remaining articles start a fresh time window at the chosen pace. A crash can leave edition01.lock. Only after confirming the process has ended and reconciling the receipts, remove the empty lock directory with rmdir edition01.lock. Keep the journal intact. Never use a new run name to bypass a pending receipt. This example trusts local files. Protect the project directory.

To delay the first publication add --start-at and a future timestamp such as 2030-01-01T10:30:00+05:30 with the actual date, time and offset you need. Choose a start within two hours and include the wait in the launch timeout. Leave the app running. A missed start by over 30 seconds or changed files stop the run. A repeated publication ID is recorded as unresolved and blocks the next request.
