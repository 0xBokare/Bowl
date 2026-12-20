# Building Your First Bowl Extension

1. In the extracted internal kit run `python3 -m http.server 8765 --bind 127.0.0.1 --directory demo`. Open http://127.0.0.1:8765/ in a normal tab.
2. Open Extensions or enter `extension studio` in Bowl Console. Turn on Developer mode. Choose New project. Edit the name and description in the manifest. The starter counts buttons. To try another action remove the first operation and select scan from the dropdown. Append it and review the generated permissions.
3. Validate extension. Check the ID, version and page.read. Save JSON to a new file. Record the displayed SHA-256. Use Install local JSON to select that file. Inspect the definition, confirm and enable it. This step is required even for testing.
4. Validate the same draft again. Review installed test becomes available for an exact enabled match. Confirm the one-use request. Check Result preview. Inspect Settings and diagnostics, load history and copy the redacted events if needed.
5. In Bowl Console use `extension prepare local.controls`. Review and use the returned command once. Never save approval tokens. Open Automation Studio to [use a compatible reader](extension-workflow-integration.md).
6. Change the version to 1.1.0 and append forms. Validate and save to another file. Review local update and the additional security.read capability. Confirm only if expected. The new definition starts disabled. Try rollback, then disable and remove with confirmation.

The developer toggle starts off and resets when the panel unmounts. Save before changing views. Opening a file never installs it. Syntax errors require manual JSON repair. Use Restore previous text to undo the most recent change.

Expand Manifest properties to edit identity, version, author, category and description alongside JSON. Adjust a role or sample row count in the operation list. Correct malformed JSON in the text editor first. Restore previous text keeps one edit. One draft can survive reopening Developer mode in the same renderer and document. Save before changing tab, moving to another window or closing. The editor never restores permission.

Load history to filter, copy matching rows or export the complete redacted history for one extension in this document. Choose the destination yourself. The console equivalent is `extension logs local.controls export`. No execution output, page data or review tokens are included.
