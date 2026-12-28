# Quick start

> Historical instructions. On the current branch use [Project, Output and the external CLI](../script-runner.md). The embedded console and shell have been removed.

Launch a verified build with a disposable profile. The browser initially opens a new tab on a fresh profile. Open the terminal using Ctrl+backtick or its UI control.

## Practice on your own local page

Start a server you control with a small HTML table and synthetic records. Substitute its address below.

```text
bowl > open http://127.0.0.1:8000/
bowl > help
bowl > page info
bowl > page scan 100
bowl > element list 0 10
```

Use the actual returned reference with `element info` to inspect metadata; never reuse old references after navigation/rescan. Review labels and target ambiguity before interacting. The prompt is not typed.

```text
bowl > extract table
bowl > data list
bowl > dataset view 0 20
bowl > export csv
```

Review the preview before choosing a destination in the native dialog. Cancel safely if unsure. Close terminal with its header or Ctrl+backtick. To browse a harmless public information site, enter `open https://example.com` in the terminal or use the address bar. Do not use real credentials in fixtures.

[Commands](../reference/terminal-commands.md) · [Automation](../user-guide/automation.md) · [Data extraction](../user-guide/data-extraction.md).
