# Run a field script without permission popups

**Development build only.** The published Alpha 1 AppImage does not include the Field script editor. Check for **Scripts → Field script** before following this guide.

**Run** starts the visible script once on the current document. You do not need an SDK connection, a pairing code or a separate approval for each line. A page can send data when an input changes, even if you never submit the form. Use synthetic values on a page you are authorized to edit.

## Try the public Selenium form

1. Open the [Selenium web form](https://www.selenium.dev/selenium/web/web-form.html) in a normal tab.
2. Use **Toggle workspace** beside the address bar. Dock the workspace on the right so the page stays visible. Widen the divider if needed.
3. Choose **Scripts → Field script → Find fields**. Bowl lists the actions available for each unique accessible name.
4. Choose **fill · Text input** and enter a value between the empty quotes. Add the remaining actions the same way, or paste the example below.
5. Check the displayed origin and all lines. Leave **Show each step** enabled to follow the changes, then press **Run**. Use **Stop** to cancel pending work.

```text
fill("Text input", "Hello Bowl")
check("Default checkbox")
select("Dropdown (select)", "Two")
uncheck("Default checkbox")
clear("Text input")
```

Expect **Completed 5 actions.** The text box ends empty, the default checkbox ends unchecked and the dropdown shows **Two**. The script never presses Submit. Stopping cannot undo an earlier change.

## Supported calls

| Call | Eligible control | Argument |
| --- | --- | --- |
| fill | Text or search input | Exact accessible name and new text |
| clear | Text or search input | Exact accessible name |
| check, uncheck | Native checkbox | Exact accessible name |
| select | Native dropdown | Exact accessible name and option label |

Find fields shows up to 100 actions per page. Use **Next fields** and **Previous fields** for longer lists. Select works on single-select controls with up to 100 options. Use a unique enabled label. Bowl checks the dropdown choices before the first write and again when selecting. A script cannot rely on an earlier line to create a missing option.

Use one call per line with double-quoted JSON strings. A trailing semicolon is optional. Each string must be nonblank, contain no control characters and fit within 200 characters. The editor allows 4,096 characters, up to 12 calls and 60 seconds per run. Turning off **Show each step** shortens the delay without changing these limits.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Field script is missing | Verify the build and choose Scripts in the workspace. The JavaScript drafts editor is a separate mode. |
| No eligible field | Check for a unique accessible name, a visible and enabled top-level control, and a supported type. Unnamed, duplicate, sensitive, hidden, disabled, read-only and embedded fields are excluded. |
| Missing or ambiguous field | Run Find fields again. Bowl checks the complete list of calls before applying the first one. Links and buttons do not consume the field budget. A scan that reaches 500 candidate fields or 12,000 visited elements cannot establish uniqueness and stops before editing. |
| The page changed | A replacement control or document invalidates the target. Check for previous effects before starting another run. |
| Cancelled during page load | Let embedded content finish loading. Check which steps already took effect. Do not automatically replay a write. |
| Busy or unavailable | Keep the page visible, finish any other active job, and stop recording or live DOM watching. Private tabs are excluded. |
| A dialog appears | Check which tool started the action. SDK pairing, workflow review and website permission requests are separate. Stop if an unexpected prompt appears. |

The editor is temporary. Switching tabs or leaving Scripts can discard your work. Copy any non-sensitive script you want to keep. Bowl compiles the supported calls into workflow v2 steps. Arbitrary expressions, loops, clicks, submission and navigation are outside this editor. For richer logic use [workflows](workflow-node-reference.md) or a [paired SDK client](sdk-field-sessions.md).

## Pages with embedded frames

A background iframe can reload or disappear while the script edits the main document. Bowl discards the old frame list but keeps the main script running when it can identify the change as child-only. This does not enable editing inside frames. Changes to the main document, a selected frame or the target control still invalidate affected work. A script never retries a cancelled write automatically.
