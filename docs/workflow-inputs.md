# Experimental protocol 1 · saved workflow inputs

An input-aware client first requests `workflow.support` with `{"inputsVersion":1}`. A browser with the original strict empty request rejects this probe. Stop in that case. Never fall back to executing without values. The reply is the unchanged version 2 workflow capability with a 12-operation ceiling.

Both `workflow.validate` and `workflow.run` take the original saved workflowId UUID plus optional inputs, an array of 1–8 unique name/value pairs. Each value is a string of at most 512 characters. Arrays, numbers, booleans, objects and null use JSON text matching the saved inputTypes. Bound input JSON must fit 2,048 bytes. Only exact declared parameter names are accepted. Legacy clients still send only the UUID.

The session needs metadata, discover, interact and extract. Validation does not dispatch actions. A run requires separate confirmation on the authorized document and consumes the session mutation budget. The browser commits to the bound inputs in the approval challenge. No extension, export, read step, temporary reference or navigation authority is added. Invalid input fails with INVALID_REQUEST. Existing scope, quota, cancellation and revocation rules apply. Never retry an uncertain submission.
