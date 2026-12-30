# Reviewed registration batches

Use a regular, authorized website with stable, unique controls and a distinct visible receipt for every submission. The target must stay on the same document and return a separate visible line exactly matching a receipt such as `Registered [R001]`. Use synthetic public records for practice.

## Try 100 records

1. From the extracted kit, run `python3 -m http.server 8766 --bind 127.0.0.1 --directory examples/registration/site`. Open http://127.0.0.1:8766/ in Bowl.
2. Open Workflows. Import and save examples/registration/hundred.json. In its records input, load examples/registration/hundred.csv. Set Batch size to 100, inspect the calculated sample scores and choose Use 100 rows.
3. Prepare and review. Read every page of exact values and the destination. Cancel on any mismatch. No writes start until the last page is approved.
4. Watch confirmed and remaining counts in Operations. Pause at step boundaries or stop. Keep the destination visible. Compare the final page receipts with the 100 IDs in the file. The initial practice receipt 106 predates this run.
5. Export masked diagnostics after execution. The row report contains positions and outcomes without submitted values. Keep the source file separately. A successful example has 100 confirmed records.

## Map your own records

Map up to five distinct named text inputs including a unique ID column. Set a single submit button name. Choose the mapped Receipt ID column and enter the text prefix, for example Registered. Each ID must contain 1–48 ASCII letters, digits, underscores or hyphens. Bowl requires a new visible line containing only the prefix followed by a space and the ID in square brackets. A page with over one million visible text characters stops the run. A generic success message cannot establish a large batch receipt. Use a trusted destination and verify receipts independently.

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
