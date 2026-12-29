# Save a read-only workflow

Open https://www.python.org/ and choose **Workflows** in a normal tab. A new draft uses the current web origin. Check that it matches the target before saving. A protected or blank tab has no eligible origin.

Import this JSON as a workflow or use it in the definition editor.

```json
{"version":1,"name":"Inspect public links","origin":"https://www.python.org","steps":[{"action":"extract","kind":"links"}]}
```

Save, validate, review the target and run. Check the result in Datasets before exporting. Import alone does not run a workflow. Refresh the plan after editing or navigating. Approval is specific to the reviewed plan and document.

For typed inputs and reviewed project processors see [Studio](../automation-studio.md). A processor launches a saved local file with separate review. The [recorder](../action-recorder.md) omits typed values. Resolve placeholders before running.
