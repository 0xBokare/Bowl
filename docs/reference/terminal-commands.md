# Terminal command reference

Source: [main registration](../../src/main.cjs), [extension registration](../../src/main/extensions/manager.cjs) and [registry/executor](../../src/core/commands.cjs), at Phase 10.3 base `f68ac8bc91ccbbd38c760f28abd06f7789fcc7c9`. **126 registered command names**, including disabled script commands. The argument ranges are extracted from source; syntax and behavior are annotated. The live `help` command is authoritative for capability labels and argument ranges.

## Conventions and scope

The displayed prompt is `0xO >`; type only what follows it. Quote arguments with spaces. Angle brackets denote required values; brackets optional values; never type these placeholders literally. Obtain actual IDs/references from the preceding list/scan, not invented identifiers. Commands are not shell commands. No unrestricted JavaScript, CDP or OS shell. Registry matches up to three command words, input bounded at 4096 characters. Results carry operation ID, tab ID, document ID, scan generation, command, duration, ok flag and data or error. Unknown commands, invalid arguments, stale targets, capability refusal, busy/timeout/cancellation and browser errors are distinct. A cancellation request cannot reverse dispatched effects.

Read-only discovery operates in the active document/selected supported same-origin frame; references expire on navigation or invalidation. Target interaction (including hover/focus/scroll) is reviewed through the native authorization gateway; no blanket loopback trust. Wait conditions default to 10000 ms, bounded 100–30000 ms. Press supports Enter, Tab, Escape, arrow keys, Home, End, Backspace, Delete, Space. Editable and sensitive controls are restricted. Extraction can still contain confidential visible text; review it. Native exports require explicit destination, ownership and scope checks. Workflows and extensions have separate one-use approvals; library/network/security/extension paths can reject private or hidden contexts. Script draft validation does not execute code. Security test is fixed local lab only. See [security boundaries](../security/trust-boundaries.md).

## Application and navigation

| Command | Args | Syntax | Behavior and returned information |
|---|---:|---|---|
| `help` | 0–1 | `help [quoted-command]` | Registry help and argument/capability metadata |
| `version` | 0–0 | `version` | Application version |
| `stop` | 0–0 | `stop` | Request cancellation; prior effects cannot be reversed |
| `automation revoke` | 0–0 | `automation revoke` | Revoke current interaction session and workflow challenge |
| `open` | 1–1 | `open <http-url>` | Navigate to HTTP(S) URL without embedded credentials |
| `back` | 0–0 | `back` | Request previous history entry |
| `forward` | 0–0 | `forward` | Request next history entry |
| `reload` | 0–0 | `reload` | Request current document reload |
| `navigation stop` | 0–0 | `navigation stop` | Stop loading and request cancellation |
| `demo open` | 0–0 | `demo open` | Open fixed loopback practice page; not in private tabs |
| `page title` | 0–0 | `page title` | Current document title |
| `page url` | 0–0 | `page url` | Redacted current URL |
| `page info` | 0–0 | `page info` | Title and redacted URL |

## Tabs and recovery

| Command | Args | Syntax | Behavior and returned information |
|---|---:|---|---|
| `tab new` | 0–0 | `tab new` | Create normal tab |
| `tab private` | 0–0 | `tab private` | Create isolated private tab |
| `tab list` | 0–0 | `tab list` | List numeric tab IDs |
| `tab switch` | 1–1 | `tab switch <id>` | Activate existing tab |
| `tab close` | 1–1 | `tab close <id>` | Close tab; pending operations may prevent close |
| `tab reorder` | 2–2 | `tab reorder <from-id> <to-id>` | Move tab before target position |
| `tab recover` | 0–1 | `tab recover [confirmation]` | Prepare or confirm disposal of crashed or cancellation-blocked target; follow returned one-use command |

## Discovery and frame scope

| Command | Args | Syntax | Behavior and returned information |
|---|---:|---|---|
| `page scan` | 0–1 | `page scan [limit]` | Create scoped snapshot; default 200, 1–500 |
| `dom tree` | 0–1 | `dom tree [limit]` | Tag-only tree in selected frame; default 300, 1–500 |
| `element list` | 0–2 | `element list [offset] [limit]` | Snapshot slice; default 0 and 50; limit 1–500 |
| `element info` | 1–1 | `element info <target>` | Resolved reference metadata without backend/context identifiers |
| `element search` | 1–1 | `element search <query>` | Filter snapshot by text query |
| `element filter` | 1–8 | `element filter <key=value> [key=value ...]` | Filter and paginate snapshot; see element targeting |
| `element refresh` | 0–0 | `element refresh` | Rescan up to 200 elements |
| `frame list` | 0–0 | `frame list` | Catalog of supported frame references |
| `frame select` | 1–1 | `frame select <frame-id>` | Choose catalog frame; stop watch first |
| `frame reset` | 0–0 | `frame reset` | Return to main frame; stop watch first |
| `page watch start` | 0–0 | `page watch start` | Start bounded mutation monitoring |
| `page watch stop` | 0–0 | `page watch stop` | Stop monitoring |
| `page watch status` | 0–0 | `page watch status` | Read monitoring status |

## Interaction and waits

| Command | Args | Syntax | Behavior and returned information |
|---|---:|---|---|
| `click` | 1–1 | `click <target>` | Dispatch native click; does not prove business success |
| `double-click` | 1–1 | `double-click <target>` | Dispatch native double click |
| `fill` | 2–2 | `fill <target> <value>` | Fill supported text field and verify observed value |
| `clear` | 1–1 | `clear <target>` | Clear supported editable field |
| `check` | 1–1 | `check <target>` | Check and verify checkbox |
| `uncheck` | 1–1 | `uncheck <target>` | Uncheck and verify checkbox |
| `hover` | 1–1 | `hover <target>` | Move native pointer |
| `focus` | 1–1 | `focus <target>` | Focus supported control |
| `element highlight` | 1–1 | `element highlight <target>` | Highlight scoped target |
| `select` | 2–2 | `select <target> <label>` | Select exact label in supported single-choice select |
| `press` | 2–2 | `press <target> <key>` | Send allowed key |
| `scroll up` | 0–0 | `scroll up` | Bounded upward scrolling |
| `scroll down` | 0–0 | `scroll down` | Bounded downward scrolling |
| `scroll top` | 0–0 | `scroll top` | Scroll to top |
| `scroll bottom` | 0–0 | `scroll bottom` | Scroll to bottom |
| `scroll to` | 1–1 | `scroll to <target>` | Scroll to supported element |
| `wait` | 1–1 | `wait <target>` | Wait for ready element; 10 s command timeout |
| `wait visible` | 1–2 | `wait visible <target> [ms]` | Wait for visibility |
| `wait enabled` | 1–2 | `wait enabled <target> [ms]` | Wait for enabled |
| `wait hidden` | 1–2 | `wait hidden <target> [ms]` | Wait for hidden |
| `wait exists` | 1–2 | `wait exists <target> [ms]` | Wait for existence |
| `wait text` | 1–2 | `wait text <text> [ms]` | Wait for matching page text |
| `wait url` | 1–2 | `wait url <url> [ms]` | Wait for URL condition |

## Extraction and datasets

| Command | Args | Syntax | Behavior and returned information |
|---|---:|---|---|
| `extract text` | 0–0 | `extract text` | Capture visible text |
| `extract links` | 0–0 | `extract links` | Capture minimized link metadata |
| `extract images` | 0–0 | `extract images` | Capture image metadata, not image bytes |
| `extract table` | 0–0 | `extract table` | Capture structured table data |
| `extract element` | 1–1 | `extract element <target>` | Capture bounded non-editable element text |
| `data list` | 0–0 | `data list` | Dataset metadata and producer/revision |
| `dataset view` | 0–2 | `dataset view [offset] [limit]` | Read committed bounded preview and export availability; defaults 0,20 |
| `data preview` | 0–2 | `data preview [offset] [limit]` | Preview current dataset; defaults 0,20 |
| `data filter` | 2–2 | `data filter <column> <substring>` | Filter dataset rows |
| `data sort` | 1–2 | `data sort <column> [direction]` | Sort dataset; asc or desc |
| `data deduplicate` | 0–0 | `data deduplicate` | Deduplicate rows |
| `data columns` | 1–10 | `data columns <column> [column ...]` | Select 1–10 columns |
| `data clear` | 0–0 | `data clear` | Clear current tab dataset/result |
| `export json` | 0–0 | `export json` | Reviewed native JSON export of eligible data |
| `export csv` | 0–0 | `export csv` | Reviewed native CSV export with formula mitigation |

## Workflows and recording

| Command | Args | Syntax | Behavior and returned information |
|---|---:|---|---|
| `workflow list` | 0–0 | `workflow list` | List local saved workflows; private denied |
| `workflow validate` | 1–1 | `workflow validate <id>` | Return strict plan summary, capability and parameter requirements |
| `workflow prepare` | 1–2 | `workflow prepare <id> [parameter-json]` | Review plan; parameter JSON defaults to empty object |
| `workflow run` | 2–2 | `workflow run <id> <approval-token>` | Execute exact approved plan once |
| `workflow status` | 0–0 | `workflow status` | Current execution status |
| `workflow stop` | 0–0 | `workflow stop` | Request cancellation |
| `record start` | 0–0 | `record start` | Opt in to manual main-frame event recording |
| `record resume` | 0–0 | `record resume` | Resume recording where allowed |
| `record pause` | 0–0 | `record pause` | Pause recording |
| `record stop` | 0–0 | `record stop` | Stop recording and retain draft |
| `record discard` | 0–0 | `record discard` | Discard recorder state |

## Script drafts

| Command | Args | Syntax | Behavior and returned information |
|---|---:|---|---|
| `script list` | 0–0 | `script list` | List local drafts; private denied |
| `script validate` | 1–1 | `script validate <id>` | Compile-only syntax diagnostics |
| `script prepare` | 1–1 | `script prepare <id>` | Disabled; returns UNAVAILABLE |
| `script run` | 1–1 | `script run <id>` | Disabled; returns UNAVAILABLE |
| `script stop` | 0–0 | `script stop` | Report disabled runtime |
| `script status` | 0–0 | `script status` | Report executionEnabled false |

## Network

| Command | Args | Syntax | Behavior and returned information |
|---|---:|---|---|
| `network start` | 0–0 | `network start` | Opt in to bounded per-tab metadata capture |
| `network pause` | 0–0 | `network pause` | Pause capture |
| `network stop` | 0–0 | `network stop` | Stop capture |
| `network status` | 0–0 | `network status` | Capture state |
| `network list` | 0–0 | `network list` | Retained redacted records |
| `network clear` | 0–0 | `network clear` | Clear retained capture |
| `network summary` | 0–0 | `network summary` | Same-origin retained-row summary; not total traffic |
| `network info` | 1–1 | `network info <id>` | Redacted details of retained request |
| `network filter` | 1–5 | `network filter <key=value> [key=value ...]` | 1–5 filters: query,method,status,type,sort |
| `network export` | 0–0 | `network export` | Reviewed native redacted JSON export |

## Security

| Command | Args | Syntax | Behavior and returned information |
|---|---:|---|---|
| `security overview` | 0–0 | `security overview` | Current origin and capture/finding summary |
| `security headers` | 0–0 | `security headers` | Passive header observations |
| `security cookies` | 0–0 | `security cookies` | Minimized cookie metadata |
| `security forms` | 0–0 | `security forms` | Passive form metadata |
| `security storage` | 0–0 | `security storage` | Storage-count observations |
| `security transport` | 0–0 | `security transport` | Transport observations |
| `security findings` | 0–0 | `security findings` | Current-origin findings |
| `security delete` | 1–1 | `security delete <id>` | Remove a finding by ID |
| `security scope` | 0–0 | `security scope` | Prepare one-use scope for fixed local lab |
| `security test` | 1–1 | `security test <approval-token>` | Run approved inert local checks; never submit |
| `security report` | 1–1 | `security report <format>` | Reviewed native report; json, md or html |

## Declarative extensions

| Command | Args | Syntax | Behavior and returned information |
|---|---:|---|---|
| `extension list` | 0–0 | `extension list` | List installed and bundled packages |
| `extension info` | 1–1 | `extension info <id>` | Installed manifest and enabled state |
| `extension install` | 0–1 | `extension install [bundled-id]` | Review bundled package or open native JSON chooser |
| `extension update` | 0–1 | `extension update [id]` | Review a newer local package; use chooser flow |
| `extension confirm` | 1–1 | `extension confirm <token>` | Confirm reviewed install/update once |
| `extension enable` | 1–1 | `extension enable <id>` | Enable reviewed installed package |
| `extension disable` | 1–1 | `extension disable <id>` | Disable package and revoke related authority |
| `extension remove` | 1–1 | `extension remove <id>` | Remove installed package |
| `extension prepare` | 1–1 | `extension prepare <id>` | Review one-use execution plan |
| `extension run` | 2–2 | `extension run <id> <token>` | Execute approved passive registered operations |
| `extension stop` | 0–0 | `extension stop` | Request cancellation |
| `extension status` | 0–0 | `extension status` | Current extension execution state |
| `extension result` | 1–1 | `extension result <id>` | Result metadata for reviewed package |
| `extension preview` | 1–3 | `extension preview <id> [offset] [limit]` | Owned dataset preview; defaults 0,20 |
| `extension filter` | 3–3 | `extension filter <id> <column> <value>` | Reviewed owned dataset filter |
| `extension sort` | 3–3 | `extension sort <id> <column> <direction>` | Reviewed owned dataset sort |
| `extension export` | 2–2 | `extension export <id> <format>` | Owned result with data.export capability; csv or json |

## Example: local fixture

```text
0xO > demo open
0xO > help "page scan"
0xO > page scan 100
0xO > element list 0 10
0xO > extract table
0xO > dataset view 0 20
0xO > export csv
```

Use a returned target with `element info`, or inspect it in the UI. Review any native approval/export; cancellation is valid. Close the terminal with its header control or Ctrl+backtick. For complete scope and errors see [automation](../user-guide/automation.md), [workflow format](../workflow-format.md), [extension SDK](../extension-sdk.md), [network inspector](../network-inspector.md), [data ownership](../dataset-ownership.md) and [terminal guide](../user-guide/terminal.md).

## Maintenance

Run `node scripts/docs-check.cjs` from the repository root to compare every table name and argument range with the registration sources. A source registration shape the checker cannot recognize fails closed. This is a static inventory, not a runtime capability test.
