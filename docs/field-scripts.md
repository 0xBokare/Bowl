# Run a field script

Open an HTTP or HTTPS form you are authorized to edit. Dock the workspace beside it and choose **Scripts → Field script → Find fields**. Choose operations to insert their exact accessible names. Enter synthetic values between the empty quotes. For example, on the Selenium web form:

```js
fill("Text input", "Bowl")
check("Default checkbox")
select("Dropdown (select)", "Two")
uncheck("Default checkbox")
clear("Text input")
```

Review the visible source and origin. **Run** authorizes these calls once without extra permission dialogs. **Show each step** slows playback. **Stop** cancels pending work. A page can send data when a control changes, and stopping cannot undo prior effects.

The editor uses a restricted call syntax compiled to Bowl workflow v2. It accepts one call per line, double-quoted JSON strings of up to 200 characters, 12 calls and 60 seconds per run. Only unique, visible, enabled top-level text/search inputs, checkboxes and native dropdowns are eligible. Missing or ambiguous fields fail preflight. A change of document or target stops the run. Use Find fields again after a page change. The editor is transient. Switching tabs or leaving Scripts can discard its contents.

No arbitrary JavaScript, click, submit, navigation, private tabs or external SDK permissions are enabled by this feature. JavaScript drafts remain separate and compile-only.
