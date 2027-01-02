# Automation Studio lab

Use the SDK examples archive from the same candidate. From its root run the server below. It exposes only the synthetic demo folder on loopback. Open http://127.0.0.1:8765/ in a normal tab. Leave it selected.

```bash
python3 -m http.server 8765 --bind 127.0.0.1 --directory demo
```

## 1 · Discover controls

On Alpha 1 type `studio` in Bowl Console. On the development branch open Workflows. In Templates choose Discover controls to make an editable copy. Inspect each block, validate, save and review the plan. Verify the origin, tab, bounds and read scope. Run and look for Search fixture and Run fixture.

![Structured branches in Automation Studio, Phase 20](studio.png)

## 2 · Fill the form

Open Fill the form. Select the Fill step. Pick Search fixture, preview the role and accessible name and check for one match. Bind the value to the string input sample. Enter demo1 at runtime. Review each proposed interaction. If needed, add Click targeting Run fixture and wait for Processed. Runtime inputs are separate from saved definitions.

## 3 · Process two records

Start fresh with Process records. Expand For each and inspect the literal array one and two. The current row supplies the fill value. Review both submissions. Look for two Processed rows. The supplied template caps the plan at 50 steps, 20 iterations and 60 seconds. Do not assume an earlier row proves the next submission succeeded.

## 4 · Inspect a table

Run Local table on the populated page. Compare headers, row count and content with the form. Review the dataset, choose a destination explicitly and export CSV or JSON. Keep spreadsheet protection enabled.

## 5 · Wait for text

Reload the form. Start Wait for results and submit a sample within five seconds. Repeat on a fresh form without submitting to observe a timeout. Check for an existing row before retrying.

## 6 · Review a branch

Open Review a branch. A visible Run fixture takes the log path. Otherwise execution stops. Step through the condition. For a bounded exercise add Repeat with count two and a masked log. Structured branches have defined insertion positions. There are no arbitrary jump edges.

## 7 · Diagnose a failure

Debug a failed check intentionally asserts the button is missing. Set a breakpoint, inspect the masked variables and step forward. Confirm the target exists, correct the assertion and validate again. Pause takes effect at safe boundaries. Resume only while the tab, document and grant remain valid. Stop cancels future work. Already dispatched actions may remain.

Record only synthetic controls. Stop recording, replace literals with inputs, then add waits and assertions. Export only a reviewed definition. Treat imports as untrusted. Save before moving to another window. A saved plan carries no grant.

## 8 · Run from Python

Follow the SDK guide to install both packages in the examples folder. Import reviewed-records.json, inspect the two records, validate, save and copy its ID from `workflow list`. Use another Bash session in the examples folder. Obtain the socket path and instance from the enabled automation service. Never store pairing credentials in arguments.

```bash
read -rp 'Socket path ' socket
read -rp 'Instance ID ' instance
read -rp 'Workflow ID ' workflow
.venv/bin/python python/program.py "$socket" "$instance" "$workflow"
```

Pair interactively. Review the plan. Check python-program.json for the two processed values.

## 9 · Run from JavaScript

Reload the demo, then use the same Bash session. Complete fresh pairing and review.

```bash
node javascript/program.mjs "$socket" "$instance" "$workflow"
```

Check the output report. External runs require a supported saved program without runtime inputs or extension dependencies. Revoke access and stop the server with Ctrl+C. [Workflow format](../workflow-format.md) · [Variables](../workflow-variables.md) · [Recorder](../action-recorder.md)
