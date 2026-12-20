# Workflow integration

In Workflows select Browse extensions in the node palette. Enable one single-action page reader first. Choose Page Information, Control Explorer or a local roleCount definition. Check the output name. A roleCount returns a number. Other compatible actions return true after success. Read this binding in a following test. Validate, save, review and run. Verify the extension ID, digest, version and requested operation in the additional native confirmation.

Only top-level single reads are supported. Each consumes one workflow operation and uses the existing lock. Extra review expires after 30 seconds. Missing, disabled, changed and quarantined dependencies fail closed. Reinsert a reviewed reader after changing it. No nested extension loops, data exports or external client invocation.

Workflow favorites and explicitly saved non-sensitive labels use browser UI storage where available. Labels follow source paths. Recheck after structural edits. Transfer draft and Receive draft move an unsaved copy within the same tab and document within 60 seconds. Runtime parameters and approvals do not travel.
