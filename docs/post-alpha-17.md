# Post-alpha 17 · automation first

## Baseline audit · 28 December 2026

The browser main revision is e45b2af4ea11cd6692c1630db475ab38609c52ad. SDK main is bf65bb307a57d0f5c1543355eaaf3ccd6c0dbab2. Both PRs remain open. GitHub compare shows the browser runner branch at 66f927e6aa327f74a44a9e57fbd7f438d4e07628 contains #32 (114e34706572949e096d2b8ff2fe961d5fe65868) plus ten commits. SDK runner fad1210dbba9bdd1bd71a996c4d79c15ef1d23e9 includes #15 (08923e07d70c337475bd89870fcc9ab72d593d69) plus three. These are the stacked bases. PR checks succeeded. [Runner baseline](https://github.com/0xBokare/Bowl/actions/runs/52268339354) is historical evidence only.

| Classification | Starting implementation |
|---|---|
| Implemented and verified | Browser identity, toolbar panels, Downloads, settings, DuckDuckGo, clean startup, sandboxed page views, GUI Project runs, active Python/Node launch, SDK explicit stale discovery |
| Implemented but incomplete | Studio v2 steps, loops, recorder, local runtime CSV/JSON, CLI dispatch, SDK workflow validation/run by saved ID |
| Implemented but defective | Shell-first package description and stale help links |
| Implemented but redundant | Terminal draft, transfer, completion and result journals behind read-only Output |
| Obsolete | PTY helper, shell sessions, xterm libraries, sudo and REPL jobs |
| Missing | Attached CLI result channel, general import mappings and hybrid script steps |
| Requires migration | Keep old profile identifiers, map legacy layout slots to Output, ignore terminal preferences |
| Requires physical verification | New builds on Kali x64, i3-4130, 8 GB |

## Reuse boundaries

The command registry and Executor own actions. References, elements, discovery, waiting, monitor and recovery enforce document scope. DOM tree is read-only. Recorder and workflow library feed the workflow store, permission gateway and existing interpreter. Script drafts and script API contracts serve the restricted editor. Local project checks and the separate process runner serve saved host programs. Neither imported data nor workflow source should launch code automatically.

Dataset operations use the scoped Dataset and safe export modules. Extraction allows up to 2,000 rows and 512 KiB. Studio's smaller runtime records contract allows 20 rows, ten columns and 16 KiB. Protocol schemas, contracts, local server, adapter and IPC remain browser-owned. The starting protocol v1 SHA-256 was 3db4d35893d404ff33de5c55bf32aa4d868ba0152d254958e4a28a57280d20ab. No automatic discovery or retry of a failed write.

## Implementation and recovery notes

This branch preserves the existing browser command dispatcher for trusted UI actions. Project and the external CLI share script-runner.cjs. The application forwards a validated request through the existing profile's single-instance mechanism. The private per-request Unix socket only carries the result and disconnect signal. It is separate from the explicitly enabled, scoped SDK server. CLI callers cannot choose an arbitrary command string. Script output, the one-use ticket and Studio processor input use distinct streams.

The Linux PTY helper, interactive shell and REPL jobs, xterm plus fit/search add-ons, renderer draft transfers, completion history and terminal result journal are retired. The preload no longer exposes terminalCommand, terminalResults, terminalTransfer, terminalTakeTransfer, terminalHistory, terminalPrefill or terminalSnapshotReply. Existing layout keys and the localTerminal name now support read-only Output, Stop and Clear. The local project, interpreter checks and clipboard focus guards remain. Older upgrade fixtures install their own locked dependencies. Do not remove old profile directories.

[Project and external CLI](script-runner.md) · [Studio](automation-studio.md) · [Recorder](action-recorder.md) · [Permissions](automation-permissions.md) · [Protocol](workflow-inputs.md) · [SDK parity](https://github.com/0xBokare/Bowl-SDK/blob/phase-17/automation-sdk/docs/automation-first.md)

The additive v1 schema digest is d352af7a54bf701f314e7efe490d6d82428f3ed918c6120faa372b3121b53b1f. Keep the SDK pin on the actual browser commit. See the [browser draft](https://github.com/0xBokare/Bowl/pull/33) and [SDK draft](https://github.com/0xBokare/Bowl-SDK/pull/16). Neither draft is a release.

## Evidence and outstanding scope

[08e692c native run](https://github.com/0xBokare/Bowl/actions/runs/52307941773) verified GUI and CLI launches, Python and Node two-row synthetic registration, the saved workflow with SDK inputs, direct CLI descriptor execution, local row processing and cleanup. [Installed clients](https://github.com/0xBokare/Bowl-SDK/actions/runs/52307978819) passed against this browser revision. These results cover those revisions only. The added Studio exercise on d5e2e30 stopped at an independent write review. The updated test expects four individual confirmations for each mode. [The 3323387 native run](https://github.com/0xBokare/Bowl/actions/runs/52309044680) passed visual and hybrid execution with both receipts and independent reviews. Check the latest PR runs before drawing conclusions.

A local Node 24.24.0 comparison used the same five-row students.csv fixture in one process. After 500 warmups per function, 11 rotating batches of 1,000 calls gave medians of 16.95 ms for the starting parser, 21.31 ms for the delimiter-aware parser and 41.20 ms for parsing plus descriptor rules. The parser adds about 4.4 microseconds per file in this sample. Post-GC heap change across all batches was +3,536 bytes. This measures the data helper only. Desktop startup, full script latency and physical memory need separate measurements.

| Area | Remaining qualification or limitation |
|---|---|
| Studio and hybrid | Use explicit processing before binding. There is no executable code stored inside a workflow. No general script nodes, XLSX importer or large streaming dataset editor. |
| CLI | Scoped sessions only. No general tab or profile administration, program imports from a client, headless launch, persistent run catalog or remote control. |
| Execution | One local program at a time. A stopped process cannot undo a site submission. Do not assume a process that detached itself is terminated. No automatic restart or safe resubmission guarantee. |
| Workspace | Existing editor, Inspector, recorder and Operations panels remain. Output is temporary. The example JSONL journals are separate local files. No unified cross-mode run history. |
| Security | Local scripts have host access. Use synthetic data. Existing site and pairing reviews remain. Independent security and accessibility reviews remain open. |

## Physical acceptance on Kali x64

Use a disposable non-root desktop account on the i3-4130 machine. Keep the ordinary account closed. Retrieve the internal candidate and matching SDK packages from successful checks on the same browser pin. Verify the supplied checksum manifests inside each extracted artifact directory with sha256sum -c SHA256SUMS. Stop on a mismatch. The internal CI image uses linux-x64 in its name. The separate bowl-automation-kit artifact contains the executable launcher and synthetic examples. Extract its tar in a new folder after checking SHA256SUMS and comparing BROWSER_REVISION to the browser pin. Use the source setup in [the exercise](script-runner.md) with the matching browser checkout and SDK, or set the following in the test account before launching the packaged build.

```sh
export BOWL_APPIMAGE="$(realpath ./Bowl-0.1.0-alpha.2-linux-x64.AppImage)"
chmod u+x "$BOWL_APPIMAGE"
export PATH="$HOME/Bowl/bin:$HOME/bowl-practice/node_modules/.bin:$PATH"
bowl doctor
bowl &
```

1. Record the commit, image hash, OS, CPU, RAM and cold-start time. Keep sandboxing enabled. Confirm Settings, browser navigation, bookmarks, downloads and restored layout in a disposable test profile.
2. Open Project and Output. Confirm typing shell input has no effect. Test copy, cancellation, rerun and Clear. Reject a script once. Confirm no submission occurred.
3. Run each registration mode on a fresh fixture and compare the two new receipts. Review reports before resetting. Reject pairing, switch tabs and revoke access on separate attempts.
4. Repeat on the same machine and fixture with the starting build where supported. Capture process count, CPU, memory at idle, after runs and after cancellation. Inspect for orphaned processes. Record limitations for features missing on the baseline.
5. Close Bowl, stop the fixture server and check the original account remains untouched. Report only redacted diagnostics and synthetic rows.
