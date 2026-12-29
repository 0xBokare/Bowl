# Data automation progress

Audit at Bowl 8e68eada6744544392e98ec1aeb488785828ef39 and SDK 72475dfb3887c8b68b0294ca1dba9b1bf6fd06fa. Both draft PR bodies still cited 1c313719 and 4b695dbb. Use runs on the exact heads for acceptance.

- A. Project already passes 1–16 ordered paths with identity checks to separate Python or Node processes. CLI and GUI share local IPC. The picker replaces the list. No attachment aliases or incremental selection.
- B–D. Custom interpreter, working directory, package imports, SDK current and explicit connections exist. Keep project trust, private-tab refusal and one-use pairing. Improve attachment management.
- E–H. Studio and bowl-session already share dataset.ts and isolated workbook.py. CSV/TSV/JSON/XLSX, one-field validation, transformations and bounded batches exist. Need joins, calculated fields, filter groups and offline commands.
- I–L. Existing Inspector, workflow editor, checkpoint loop, approval gateway and college journals cover discovery, mapped actions and conservative receipt handling. Existing file-reports covers compressed JSON and CSV. Preserve these. Need reusable mapping and prepared exports.
- M–Q. Test identical sources, mixed-format preparation, failure cases, installed clients, native and packaged application. Keep physical Kali checks separate.

Resume from the existing branches. Check git log, run node --test tests/records17.test.cjs tests/script-runner.test.cjs and compare both dataset.ts files before synchronizing the SDK pin.

## Implementation and qualification checkpoint

- 3592a38 records the audit. 78bcbde adds size, ordering, removal, replacement, names and dependency hints. f2ebc41 shares bounded decimal calculations, filters and joins. c28ae36 adds Studio, guarded exports and the three-file tutorial fixtures. 0fc3ae6 adds a field mapper and the XLSX, SQLite and streaming exercises. SDK d0f5883 contains the shared runtime. See the SDK pin for the qualified browser and the bundle REVISIONS for both IDs.
- Local verification included type checking, 14 script/record tests, the two preparation programs and the streaming example. Run node --expose-gc tests/data-performance.cjs for 100, 1,000 and 10,000 rows and python3 examples/data-automation/invoice.py for 100,000 lines. Do not extrapolate these results to Kali.
- Native run 52530779477 passed mixed preparation and receipt tests, then the inventory check encountered the earlier server shutdown. This revision moves shutdown after the inventory test and verifies the disabled state. Recheck Native script runner and SDK qualification at the exact commits. Do not count a previous run as final evidence.
- Open items include physical testing, non-English field discovery across sites, virtualized editing beyond paged previews, broader formula tools and library compatibility. Imports are untrusted. Run only reviewed scripts and use no real student data.
- Resume with the tutorial in data-automation.md. Compare the browser and SDK copies of dataset.ts and workbook.py, check the native screenshot archive and review each Actions job on the PR heads. Retain earlier CI failure evidence.
