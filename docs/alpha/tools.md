# Use the developer workspace

Ctrl+Shift+E opens the workspace. Dock beside a page for picking or pairing. Use panel groups for a split view, float a tool over the page or detach it into a native tool window. Save drafts before changing windows. Hide tools to return to browsing.

## Bowl Console

Ctrl+backtick opens the terminal. Choose Bowl Console, then type the text after `bowl >`. Start with help, follow completion suggestions, quote arguments containing spaces and reuse only IDs from the current document. For example, on the local demo run these commands separately.

```text
bowl > help
bowl > page info
bowl > page scan 200
bowl > dom find button
bowl > extract table
bowl > workflow list
```

Expect command metadata, page details, interactive candidates, matching read-only nodes, a dataset and saved workflow IDs respectively. A missing table is a useful signal to check the selected page. See the [204-command inventory](../reference/terminal-commands.md) for argument counts, capabilities, return information and related commands. CI compares it with browser registrations. No command here falls through to a shell.

## System Terminal

Choose System Terminal → Bash → New session. These commands run on the operating system **with your account permissions**. Check the working directory before running scripts.

```bash
pwd
python3 --version
node --version
```

Optional Zsh and Fish require local installation. Python and Node sessions accept their own language. In Bash, start a file with `python3 sample.py` or `node sample.mjs`. Ctrl+C normally interrupts the foreground program. Exit shells with `exit`. Split or detach sessions to work side by side. Closing a view may leave the underlying session alive. Close the session itself and investigate any unconfirmed cleanup warning.

## Project workspace

Open a disposable folder. Review the path before granting trust. In Explorer create sample.py, enter `print("hello")` and save. Search the project for hello. Choose an interpreter and review Run File before execution. If the disk file changes externally, preserve a copy of your edits and compare before reloading or overwriting. Trust limits project operations but cannot confine a shell to the project directory.

## Inspect a page

Select Elements → Explore on an ordinary web tab. Pick a control or cancel with Escape. Traverse parents and children. Compare styles, computed values, layout box, available computed accessibility and separate heuristic hints. Check the highlighted region before generating a locator. Preview the matched control and resolve duplicates explicitly. **Add to Workflow** inserts a draft step. Validate edits and review again before execution.

Find accepts up to four simple CSS compounds joined by spaces or `>`. Try `section > button.primary` or `//button`. Limited XPath allows simple exact predicates such as `//button[@id='submit']`. A final `[2]` selects the second result globally. Wildcards, arbitrary axes and expressions are unsupported. Search inside a selected subtree to narrow the result.

Pages return up to 20 node rows. A partial response cannot establish uniqueness. Watch an expanded branch, pause updates to investigate churn and refresh after overflow. Reacquire references after page replacement. Read-only handles do not authorize writes. Supported same-origin frames and open shadow roots have traversal limits. Closed roots and unrelated origins remain inaccessible.

In Data inspect column names and sample rows. Check nested lists, merged cells and inferred repeating groups manually. Confirm visible columns before exporting a reviewed CSV or JSON file. Never treat inferred fields as guaranteed.

## Diagnostics

Enable Network Inspector for the current fixture before reloading. Compare request timings in the waterfall with Performance process samples. Use diagnostic events to correlate failures. Security and Privacy summarize observed headers, storage and policy. Missing observations do not prove safety. Stop capture and review the redacted report before choosing an export destination.

[Native terminal](../native-terminal.md) · [Project workspace](../project-workspace.md) · [Developer workspace](../developer-workspace.md) · [Reports](../report-generation.md)
