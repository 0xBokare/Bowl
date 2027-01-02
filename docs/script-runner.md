# Run a saved script in Bowl

[Alpha 2 installation, Graphite navigation and CLI setup](alpha-2.md)

[Choose a data file and run the student example](../examples/college/README.md). For a script, **Project → Choose data** accepts 1–100 ordinary files of any format inside the trusted project. Select multiple files together. Each is passed as a separate `--data` and absolute path pair. Repeat `-d` on the command line. Check the displayed paths before running. Scripts that accept one file, including the college example, still need exactly one. [Read two inputs, filter the active page and write CSV and compressed JSON](../examples/file-reports/README.md).

The editor still opens UTF-8 text up to 1 MiB. Attachments use paths and can be larger. Bowl checks file identity, size and timestamps around approval and hashes files up to 1 MiB. Paths can change after launch. Validate data in your script and work from a private, stable copy when processing important records. Links and special files are rejected. The CLI also limits the serialized launch request to 16,000 bytes. The Studio importer below has its own format and size limits.

Alpha 2 candidate or matching development source. Check out `phase-17/automation-first` in Bowl and `phase-17/automation-sdk` in Bowl-SDK. Released binaries and SDKs do not provide this interface. Older screenshots and terminal walkthroughs describe earlier builds.

## Internal packaged build

The following paths refer to separate GitHub Actions archives. For the combined download use the Alpha 2 instructions above.

Use matching push artifacts from the [browser](https://github.com/0xBokare/Bowl/actions) and [SDK](https://github.com/0xBokare/Bowl-SDK/actions) branches. Extract each ZIP into its own directory. Verify the candidate and kit checksums there. Use the SDK distributions from the corresponding SDK run. Set the paths below to your own extracted directories. Use a fresh practice directory. The launcher uses Node 22 or newer.

```sh
cd "$HOME/bowl-candidate"
sha256sum -c SHA256SUMS
export BOWL_APPIMAGE="$PWD/Bowl-0.1.0-alpha.2-linux-x64.AppImage"
chmod u+x "$BOWL_APPIMAGE"
cd "$HOME/bowl-kit"
sha256sum -c SHA256SUMS
cat BROWSER_REVISION
tar -xf bowl-automation.tar
export BOWL_SOURCE="$PWD"
export PATH="$BOWL_SOURCE/bin:$PATH"
mkdir "$HOME/bowl-practice"
cd "$HOME/bowl-practice"
python3 -m venv .venv
.venv/bin/python -m pip install "$HOME"/bowl-sdk/python/*.whl
npm install --ignore-scripts "$HOME"/bowl-sdk/javascript/*.tgz
bowl doctor
bowl &
```

Keep this terminal open. Follow Student registration below. If AppImage mounting fails, use the normal desktop prerequisites. Never disable Chromium sandboxing.

## Linux source setup

Use Node 22, npm, Python 3 with venv support and the normal Linux desktop sandbox. Start from the browser checkout with Bowl-SDK beside it. Use the same Linux account and profile for both launches.

```sh
npm ci
node node_modules/electron/install.js
npm run renderer:build
export BOWL_SOURCE="$PWD"
export PATH="$PWD/bin:$PATH"
sdk="$(realpath ../Bowl-SDK)"
npm ci --prefix "$sdk/packages/javascript"
npm run build --prefix "$sdk/packages/javascript"
mkdir -p "$HOME/bowl-practice"
cd "$HOME/bowl-practice"
python3 -m venv .venv
.venv/bin/python -m pip install "$sdk/packages/python"
npm pack "$sdk/packages/javascript"
npm install --ignore-scripts ./bowl-sdk-*.tgz
cp "$sdk/examples/python/active.py" automation.py
cp "$sdk/examples/javascript/active.mjs" automation.mjs
bowl &
```

1. Open a regular web page you control. In **Project**, open and trust only your practice directory. Review every file and dependency. Local programs have your Linux account's access. Keep confidential data out of stdout and stderr.
2. Enable **Automation Server** in Toolbox preferences. Keep the intended page active. Save any edits before launching.
3. In Project, open a file and choose **Run on active tab**. For Python select the project interpreter at `.venv/bin/python` using its absolute path. **Run File** runs ordinary calculations without providing a browser connection.
4. Alternatively, run one command below in the same Linux terminal. The CLI chooses the project virtual environment for Python if present. The working directory inside the program defaults to the project root.

```sh
bowl -a -s automation.py
bowl -a -s automation.mjs
```

5. Confirm the script and target in Bowl. Review the SDK request in Automation Server before the pairing code expires. The examples print the page title. Use **Ctrl+backtick** to view Output, stop the process or clear its text.

The CLI waits for the process in the existing instance. It returns the exit code and bounded stdout and stderr. Use --json for one result object. Ctrl+C disconnects and requests cancellation. Check the page before repeating a write. One process can run at a time. Output retains the last 65,536 characters. Interactive stdin, shell scripts and private tabs are unavailable. Use .mjs for ES modules. In CommonJS use dynamic import to load the SDK, as shown in [automation.js](../examples/classroom/automation.js). Run it with `bowl -a -s automation.js`.

Use Browser.current() once per active-tab launch. It requests metadata by default. Additional capabilities still need authorization. Navigation or revocation can invalidate access. Check the last confirmed record before retrying any submission.

## Classroom exercise

Copy the contents of `examples/classroom` into the practice project. In that folder run the following in a separate Linux terminal.

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory site
```

Only the fixture page is served. Open http://127.0.0.1:8765/ in Bowl. In the first terminal, run `bowl -a -s register.py`. Approve the requested operations in Bowl. The example validates both synthetic rows before any edits, calculates the percentage with a sample 40% pass threshold, and checks the complete receipt before waiting ten seconds for the next student. The page keeps receipts in memory. If interrupted, inspect the page before doing anything else. Refresh to reset this demonstration only.

The default five-minute session and twelve-mutation limit allow two records with five fields and one submit each. This is a practice form. Do not put real student information in this sample.

## Student registration

Use a new practice folder with both SDKs installed as above. Copy the files and start a loopback-only page. The web root contains only the public fixture.

```sh
cp -R "$BOWL_SOURCE/examples/registration/." .
export PATH="$PWD/node_modules/.bin:$PATH"
python3 -m http.server 8766 --bind 127.0.0.1 --directory site
```

In another Linux terminal with the same PATH, open the folder in Project. Trust the reviewed samples only. Enable Automation Server. Open http://127.0.0.1:8766/ in a regular tab. Run one of these commands or select the corresponding saved file in Project and choose **Run on active tab**.

```sh
bowl -a -s registration.py
bowl -a -s registration.js
bowl run --active --script registration.py -d students.csv --timeout 60000 --json
```

Review the target and pairing request. Use a fresh fixture page for each comparison. Both scripts check existing roll numbers, fill five fields, submit and wait for a matching receipt. There is a ten-second delay between submissions. Expect 101 and 102 alongside pre-existing 106. Row 3 is below 40, row 4 duplicates 101 and row 5 has an invalid email. Check python-report.jsonl or node-report.jsonl. Each report records row numbers and statuses. Keep it until reconciled. Use the matching SDK with submission helpers. Both languages accept the same ordered header and up to 20 nonblank single-line records (16 KiB total), including quoted commas. A single exact visible receipt is required. Conflicting or incomplete results stop the run.

The college, registration and pet examples accept one roster at a time. Custom projects can still use repeated `--data` arguments. Use `python3 registration.py --audit` or `node registration.js --audit` from the original project to check local registration history without pairing or submitting. Resolved rows include skips. Verify actual receipts at the destination before resuming.

Keep the report and all attempt marker files together in the original working directory. For the same batch, use the script argument `--resume` only after checking the destination. Bowl checks the input digest, ordered history, attempt markers and prior receipts. An empty, partial or older report, a missing marker or an uncertain submission requires manual reconciliation. Even a cancelled pairing can leave an empty report. Never delete history to force a retry. Losing all local state or switching script languages can defeat local duplicate detection. For an independent practice run use a fresh project copy and a fresh fixture. Reloading resets this in-memory practice page. Never use that as recovery on a real service.

### Studio and hybrid runs

1. On a fresh fixture, import roster.json in Workflows and review the two-iteration loop. Save it locally. The page looks up known students by roll number. It rejects duplicates and unknown students. The workflow checks the confirmation after each click.
2. In the records input, expand **Data · import and prepare records**, select students.csv and set Required to name, Check email to email, Duplicate key to roll_number, Minimum field to marks and Minimum value to 40. Confirm that only rows 1 and 2 remain. Bind with **Use 2 rows**.
3. For the hybrid alternative, leave those rules empty after loading the CSV. In the docked workspace choose **Process with a local script**, enter prepare.py and review **Process selected rows**. Check and bind the two returned rows. The processor reads and writes one JSON object with version 1 and a rows array. It receives no Bowl session ticket. The 30-second limit and JSON validation do not sandbox host code.
4. Validate, review and run. Compare receipts with the script run. The basic roster has no journal. Import alone never starts code.

For external workflow use, replace the placeholder workflowId in registration.json with the UUID of your saved workflow. Set BOWL_SOCKET and BOWL_INSTANCE from Automation settings. Use the hidden prompt for each one-use code. The descriptor specifies input rules and points to an existing plan. It cannot import or execute arbitrary workflow files.

```sh
bowl workflow validate registration.json -d students.csv
bowl workflow run registration.json -d students.csv
```

### CLI reference

Use bowl doctor to check the executable and display environment. Launch with bowl or bowl open URL. For a packaged development build set BOWL_APPIMAGE to its absolute executable path and keep bin/bowl on PATH. Node 22 is required. Script commands accept --cwd, --interpreter, --timeout (100–7800000 ms), --json and arguments after --. The dataset path is passed as --data PATH to your program. Keep paths inside the project. Avoid secrets in arguments. A rejected launch can return 4, a missing browser 3, invalid arguments 2, timeout 124 and interruption 130. Programs can independently return those codes.

The npm companion bowl-session handles status, scoped tabs list, inspect, extraction and saved workflows. Protect any redirected output. See [workflow inputs](workflow-inputs.md).

## Import a spreadsheet

Choose UTF-8 CSV, TSV, JSON string records or XLSX. Use one visible worksheet with a contiguous header starting at A1. Give each column a unique, public identifier like roll_number. Save dates and leading zeros as text. Bowl reads raw values without Excel formatting. Remove formulas, merged cells, hidden rows and columns and macros. Legacy XLS is unsupported. XLSX needs /usr/bin/python3.

A source can contain 10,000 records within 2 MiB, ten columns and 200 characters per field. XLSX expansion is capped at 16 MiB and the converted JSON at 4 MiB. For ordinary workflows filter first, then choose 1–20 rows per batch. For larger batches use [ID-based receipts](batch-processing.md). Reduce batch size if a serialized runtime input exceeds 512 characters. A local processor exchanges up to 20 records within 16 KiB.

## Run a processor inside a workflow

Open examples/registration as the Project. Import process-roster.json and bind all five sample rows without filtering. Review prepare.py and run on a fresh fixture. The process step passes the records as JSON over stdin and stores the two eligible results as eligible for the following loop. Scripts run with your OS account privileges and receive no automatic SDK ticket. Deny unexpected paths. A delay step accepts 100 to 30,000 milliseconds within the run deadline.

## Review a batch and recover

Import verified-batch.json on a fresh fixture. Bind only the two eligible records from step 2 above. Check both roster numbers, the destination and the named controls before approving the plan and the ordered writes. Expect a ten-second delay after each click. Inspect the receipts. Rerun the same saved ID with identical inputs and confirm continuation. Completed rows should be skipped.

Only a single top-level checkpointed forEach with a final wait or assertion supports this recovery. Bowl stores up to 100 keyed progress records per profile. A changed definition, ID or input starts separate progress. Check the site first. For an interrupted row, confirm a skip only after independently finding its receipt. If uncertain, decline and reconcile manually. A page message cannot prove a database commit.

For the standalone examples, leave the report file in place and run the same command with --resume on the same live page. Check the journal and receipts first. Missing receipts or a changed batch stop recovery. Do not reload the synthetic page during recovery.

## Local Linux commands

Put --profile first on every invocation to keep the practice session separate. Use a lowercase letter followed by up to 31 lowercase letters, digits, underscores or hyphens. Open a normal page before requesting management actions. Review each request in Bowl.

```sh
bowl --profile practice open http://127.0.0.1:8766/
bowl profiles list
bowl --profile practice tabs list --all
bowl --profile practice workflow list
bowl --profile practice runs list
bowl --profile practice -a -s registration.py
```

Use tabs new, tabs select ID or tabs close ID with a listed tab. Use record start, pause, resume, stop or discard with the record prefix. Use runs show UUID for a run summary. Use runs cancel UUID or stop for a running local script. Workflows retains the latest 200 profile summaries with ID, run type, state, start and duration. Inputs and console output stay out of these summaries. Stopping cannot undo a submission.

## Multi-file preparation

See [the Excel and website tutorials](data-automation.md) and [the recipe and command reference](data-transformation.md). Project supports adding, replacing, reordering and removing attachments. A named input adds --alias name=1 after the ordered --data arguments. Positions start at one. Only set aliases for programs that accept them. From a terminal use `bowl -a -s process_inputs.py -d marks.csv -- --alias marks=1`. Changes clear manually entered arguments. Check file paths and interpreter again before running.

## Reusable projects

Use [the multi-file walkthrough](../examples/project/README.md) to insert individual fields into Python and JavaScript at the editor cursor. Run File can request up to 10,800 seconds for a reviewed local program. The default is 300 seconds. Reviewed active-tab projects can request 7,800 seconds with the matching SDK. The 128-request and 12-mutation limits remain in force. See the walkthrough for optional evidence exports. Local file APIs may read a project folder without putting every file on the attachment list. Save all modified tabs before running.

## Editing and checkpoints

In Project, open the main file, helpers and UTF-8 inputs. Search open files uses exact case-sensitive text including unsaved edits. Choose a result to select it, then type to replace it. Common declarations only recognizes simple Python and JavaScript declaration patterns. It can match comments and does not resolve imports. The first 50 matches are shown. Ctrl+Space offers SDK method names in Python, JS and TS files. Syntax warnings cover the current viewport and are parser hints. Run the relevant tests before using a real destination.

Try Run File on examples/project/debug/checkpoint.py or checkpoint.mjs. Check Output and choose Continue script or Stop. To use this in another project, put the helper beside your entry point. Python can use `from checkpoint import checkpoint` then `checkpoint(rows=rows)`. ES modules can use `import { checkpoint } from "./checkpoint.mjs"` then `await checkpoint(12, { rows })`, supplying the line number. Each explicit checkpoint reports up to 16 names and types. Use simple identifiers and keep sensitive data out of variable names and ordinary logs. Scripts can write arbitrary output. A checkpoint waits only where called. Timers, the script deadline and requests already dispatched can continue. Use up to 1,000 checkpoints. CLI launches also need Bowl's Output panel to continue.

For scheduled publishing see examples/project/articles/main.mjs. Start in preview mode. For a live run use an authorized endpoint with the documented receipt contract. Keep Bowl and the computer awake and allow time for review and the final response. Progress includes an estimated last slot. An interrupted journal needs manual reconciliation before another run. Never restart a publication under a new name without checking the website.

## Document operations

Use the [reviewed batch walkthrough](batch-processing.md) for Python and JavaScript. Use a fresh active-tab launch for independent tasks. Add only the required capabilities. On a trusted regular page, request extract to save a reviewed PDF or full PNG with Python page.save_evidence or Node page.saveEvidence. For an element PNG pass "element" and a current element reference. Review all content, including off-screen data. A screenshot is a crop, so overlapping content can appear. Frames, file fields and common credential controls block capture. The checks cannot identify all private information. Limits include 12 million pixels and 4 MiB per file.

Use page.attach with a unique visible file input ID, discover and interact. Choose up to eight regular files totaling at most 32 MiB. The page may upload immediately. With interact and navigate, use page.download with a direct same-origin URL without credentials, query or fragment. Confirm the saved file in Downloads. A requested download does not prove completion.

After an approved same-origin navigation or reload, close the previous client and request Browser.next_stage in Python or Browser.nextStage in Node. Review the new document and pair again. Use fresh references and verify the destination before continuing. Up to nine new stages share the launch deadline. Cross-origin navigation and automatic retries of uncertain writes are excluded.

### Verified downloads and stage changes

With metadata, navigate and interact, Python page.download_verified(url) and JavaScript await page.downloadVerified(url) first probe page.downloadSupport. Protocol v1 adds this read and page.downloadVerified as a mutation. The probe returns version 1. The mutation accepts the same URL as page.download and returns saved, suggestedName and bytes only after publication. The suggested name comes from the website. The private destination path stays in Bowl. Approval, staging and transfer share a 20-second operation deadline. Cancellation stops pending work where possible. If the reply is lost, check Downloads before making another request. Older browsers return UNSUPPORTED_METHOD. No automatic fallback or retry occurs. Use the original request-only API for slow downloads.

A completed receipt group can request a fresh session using next_stage or nextStage on the same active document. Every additional group requires fresh pairing and exact write review. A failed or cancelled group cannot use this path. Stop All revokes outstanding handoffs.

### Line debugger

Click the narrow gutter in a saved Python or JavaScript entry file or press F9 on an executable line. Toggle the same point to remove it. Run File or Run on active tab uses up to 64 entry lines. From a system terminal use `bowl -a -s main.py --break-at 8 --break-at 12`. See Output in Bowl for Continue script, Step into, Step over, Step out and Stop. The line number and up to 16 variable names and types appear there. Keep private information out of variable names, printed output and exceptions. Stops share the script deadline and do not freeze the website.

Use Python 3.10+ or Node 22+. Python uses trace events on the main thread. Node uses a private worker attached to the launched process. No debugging listener is opened. Blank lines may be skipped or map to the next statement. Debug the entry point and synchronous helpers below its folder. External libraries, child processes and worker threads are outside the intended stepping scope. Async boundaries may resume at a different statement. The original explicit checkpoints also remain available.

For a conditional stop in a script, import `checkpoint_if` from the Python checkpoint example and call `checkpoint_if(total < 120, total=total)`. In Node import `checkpointIf` and use `await checkpointIf(total < 120, 15, {total})` with the actual line number. Pass a boolean computed in your script. Only names and types appear in Output. False conditions continue immediately.

### Project environment

Open a root package.json, package-lock.json or requirements.lock and expand Dependencies to filter the current editor contents. This preview reads the file without running installation scripts. Use Project environment in a trusted project with saved changes. On Linux the setup buttons use /usr/bin/python3 and /usr/bin/npm. Python needs the system venv package. Create .venv in a fresh folder, then select .venv Python for Python scripts. Install requirements.lock accepts one fully pinned package per line with a SHA-256 wheel hash. List every dependency. The Python installer requires wheels, hashes and an active virtual environment. Install package-lock.json accepts a standalone npm v3 lock with integrity-pinned npm registry archives and no existing node_modules. It runs npm ci with install scripts disabled. Other package managers and editable installs remain external terminal tasks.

Inspect the project, lock files and requested command before approval. Setup uses local account permissions and may contact package registries. Cancellation may leave a partial installation. Keep the same project open until Output reports exit 0. Existing environments are never removed automatically.

### Project text search and replacement

Search and replace scans literal, case-sensitive text in trusted project files, excluding links, common dependencies and build folders. The scan stops after 500 file attempts, approximately 16 MiB or the project traversal budget. Review the partial scan indicator. Open matching files to edit them. Preview the match counts per open tab before applying. Edits are staged in memory. Check each modified tab before Save all. At most 12 tabs can be changed together. External changes still require conflict resolution.

### Scheduled project runs on Linux

Use the external launcher with your normal desktop user. Pick a future date with a time zone. Use trusted scripts, helpers and dependencies. The queue stores absolute paths and SHA-256 digests for the entry script and explicit data files under a private per-profile directory in your home folder. It cannot detect changes to imported packages or undeclared files.

```sh
bowl queue add 2030-02-01T10:00:00+05:30 ./register.py ./students.csv
bowl queue list
bowl queue work
bowl queue report > jobs.csv
```

Run one worker and keep the desktop awake. The worker can wait while Bowl is closed. At the due time it invokes the normal active-tab launcher. Open the intended site and be available for review. No approval is stored. The worker exits when empty or on the first problem. Restart work to process pending jobs. Use `bowl queue cancel UUID` before a job starts. A late start by more than 30 seconds or changed inputs prevents launch. Each file is limited to 32 MiB. The script has a 7,800-second timeout. Split longer work into independently verified jobs.

The report lists scheduling and process outcomes. Completed means script exit zero. Verify website receipts separately. A claimed or uncertain job requires manual reconciliation and is never replayed. Stop a live script using Bowl's Stop control. Closing the worker alone does not reverse a browser action.

### Closed file replacements

Use Preview closed files for a literal search in a trusted project. Inspect every listed path and match count before saving. Up to 50 matching closed files with a combined four million UTF-16 units can be changed per preview. The content scan excludes dependencies, links and unreadable files. A truncated scan blocks the operation. If a file conflicts, earlier saves remain. Open tabs use the separate unsaved preview.

### Scheduling in the Project panel

Save a Python or JavaScript file in a trusted project. Choose its data files and run options, expand **Schedule a run**, select a local date and time and optionally select **Use this active document**. Choose **Schedule saved script**. Return to that section to view, cancel or dismiss entries. Review the normal launch prompt at the due time. Launched means the script started. Check Output and Run history for its result.

Keep Bowl and this project open. This session holds up to 20 entries for up to seven days. An unavailable runner, revoked trust, unsaved edits or a changed script, attachment or target can block the run. Starts over 30 seconds late are missed. This includes time spent checking files and waiting for the review dialog. If the window expires, review the job and schedule a new time. Stop All clears scheduled entries. Schedules end when the project closes. Use the independent CLI queue for persistent scheduling. Neither option stores approval. Review helper files and dependencies separately.

For a same-origin redirect use a fresh SDK stage. The optional Python keyword expected_path and Node second argument restrict the new stage to a named pathname such as /registration/stage-two. Confirm the new document and check the receipt before continuing. Query strings and fragments are excluded.

For project navigation to a simple same-origin path, **Allow and request pairing** combines the navigation and next pairing request. Use the exact same expected path in the SDK. A redirect to a different URL, added query or fragment, changed origin or changed tab cannot use this choice. Check the new URL and capabilities in Automation Server and approve the new client there. **Allow once** keeps the separate pairing dialog. The previous document grant always ends.

## Multi-file launch budgets

Choose up to 100 distinct project paths for immediate GUI and CLI runs. The serialized path list must fit 16,000 bytes. The CLI also limits the complete launch specification to 16,000 bytes. Each alias consumes two of the 32 argument entries. Use a directory reader in trusted code for larger collections. The persistent CLI queue also accepts up to 100 distinct data files within the 16,000-byte launch budget and requires an ISO timestamp with an explicit time zone. A queued run still requires approval. A completed process is not proof of a successful submission.

### Preview large text files and save a schedule

In a trusted project, select **Choose data → Preview → Read first page** on a UTF-8 attachment. Next and Previous read up to 64 KiB per page without splitting characters. Advance skips 5, 10 or 25 pages and checks the revision at each UTF-8 boundary. The viewer keeps 64 previous positions. The editor shows the encoded byte count before saving. For attachments up to 8 MiB, choose **Edit page as copy**, enter an unused project path and **Save full copy**. The edited page must fit 64 KiB. Editing can normalize mixed line endings on that page. Other pages remain byte-identical. One unsaved page draft stays in the workspace when switching scripts. Save it or confirm discard before running. Save before closing Bowl or moving to another window. Drafts live only in renderer memory. The original stays attached, so select the saved copy explicitly to run with it.

**Run history** on regular tabs lists up to 200 profile-wide runs. Filter by type or outcome, refresh, then copy the matching CSV. It excludes paths, arguments, field contents and script output. **Project environment** opens dependency manifests for review before installation. Save or discard changes before setup. Use a local script for binary files, larger edits or streaming output. If the file changes, close and reopen the preview.

Under **Schedule a run**, set the time, enter a unique draft name and click **Save schedule draft**. This creates a private file named NAME.schedule.json in the project root. Keep it out of version control if filenames are confidential. To restore it after restarting, open the same trusted project and saved script, enter the name and click **Load schedule draft**. The browser checks the script and inputs for changes. Check the time, runtime, arguments, working directory, aliases and target again. Choose **Schedule saved script** explicitly. Loading never queues a job, renews approval or replays an interrupted submission.


**Saved schedules** lists matching draft files in the trusted project root. If a large directory listing is incomplete, enter the draft name manually. Open the original script, select the draft, then choose **Load schedule draft**. Verify the displayed UTC instant, restore any arguments, choose the target and schedule again. Closing Bowl cancels in-memory jobs. No saved file starts a job automatically.

The local time picker rejects skipped and repeated times during daylight saving changes. Use an explicit offset with the CLI queue for a repeated hour. A queued job checks the 30-second launch window again after hashing files.
