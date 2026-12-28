# Post-alpha 17 · automation first

## Baseline audit · 28 December 2026

The browser main revision is e45b2af4ea11cd6692c1630db475ab38609c52ad. SDK main is bf65bb307a57d0f5c1543355eaaf3ccd6c0dbab2. Both PRs remain open. GitHub compare shows the browser runner branch at 66f927e6aa327f74a44a9e57fbd7f438d4e07628 contains #32 (114e34706572949e096d2b8ff2fe961d5fe65868) plus ten commits. SDK runner fad1210dbba9bdd1bd71a996c4d79c15ef1d23e9 includes #15 (08923e07d70c337475bd89870fcc9ab72d593d69) plus three. These are the stacked bases. PR checks succeeded. [Runner baseline](https://github.com/0xBokare/Bowl/actions/runs/52268339354) is historical evidence only.

| Classification | Starting implementation |
|---|---|
| Implemented and verified | Browser identity, toolbar panels, Downloads, settings, DuckDuckGo, clean startup, sandboxed page views, GUI Project runs, active Python/Node launch, SDK explicit stale discovery |
| Implemented but incomplete | Studio v2 steps, loops, recorder, local runtime CSV/JSON, CLI dispatch, SDK workflow validation/run by saved ID |
| Implemented but defective | Shell-first package description and stale help links |
| Implemented but redundant | Terminal draft, transfer, completion and result journals behind read-only Output |
| Obsolete | PTY helper, shell sessions, xterm libraries, sudo and REPL jobs |
| Missing | Attached CLI result channel, general import mappings and hybrid script steps |
| Requires migration | Keep old profile identifiers, map legacy layout slots to Output, ignore terminal preferences |
| Requires physical verification | New builds on Kali x64, i3-4130, 8 GB |

## Reuse boundaries

The command registry and Executor own actions. References, elements, discovery, waiting, monitor and recovery enforce document scope. DOM tree is read-only. Recorder and workflow library feed the workflow store, permission gateway and existing interpreter. Script drafts and script API contracts serve the restricted editor. Local project checks and the separate process runner serve saved host programs. Neither imported data nor workflow source should launch code automatically.

Dataset operations use the scoped Dataset and safe export modules. Extraction allows up to 2,000 rows and 512 KiB. Studio's smaller runtime records contract allows 20 rows, ten columns and 16 KiB. Protocol schemas, contracts, local server, adapter and IPC remain browser-owned. The starting protocol v1 SHA-256 was 3db4d35893d404ff33de5c55bf32aa4d868ba0152d254958e4a28a57280d20ab. No automatic discovery or retry of a failed write.
