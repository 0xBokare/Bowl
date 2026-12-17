# Phase 12 implementation and acceptance

Base: verified Phase 11 revision `990e7383cccae37645471ae681fc5b8b6c10d6dd`, open PR #16. Phase 12 draft PR [#17](https://github.com/0xBokare/zero-brouser/pull/17) targets that branch, not the default branch. Browser and SDK repositories remain separate. SDK repository inspected empty; no changes or publication.

## Verified results

- [Full regression CI](https://github.com/0xBokare/zero-brouser/actions/runs/50036956496), revision `cb42bb3`: all checks successful, including actual packaged launch, unpacked helper and release inventory. This predates the packaged PTY execution test.
- [Expanded native acceptance](https://github.com/0xBokare/zero-brouser/actions/runs/50037773582), revision `c9a4d05`: seven of seven stages, actual Bash/Python/Node scripts, Python and Node REPLs, native UI placement preserving PID, workspace revocation and process cleanup.
- [Bounded stability](https://github.com/0xBokare/zero-brouser/actions/runs/50035497747), revision `862e37f`: PASS. Earlier native implementation checkpoint only.
- [Dependency lock review](https://github.com/0xBokare/zero-brouser/actions/runs/50032281610): npm-generated pinned CodeMirror 6 dependencies, zero reported audit vulnerabilities at review.
- [Native gallery](assets/phase12-screenshots/README.md): 18 distinct WebP captures with source metadata and SHA-256 hashes.
- [Packaged PTY execution run](https://github.com/0xBokare/zero-brouser/actions/runs/50037773584): qualification added, result not yet verified when writing this report.

| Acceptance criterion | Status | Evidence / limit |
|---|---|---|
| Real OS shell | PASS | Actual Linux Bash PTY native test |
| Native terminal commands | PASS | pwd, TTY, resize, Ctrl+C, script run |
| Original browser console | PASS | Existing regressions and native profile switch |
| Terminal profiles | PARTIAL | Bash/Python/Node verified; default shell detection, optional Zsh/Fish not exhaustively exercised |
| Multiple independent sessions | PASS | Six sessions in expanded native run |
| Process ownership independent of view | PASS | Main-owned PID |
| Supported layout movement preserves active processes | PASS | Right/bottom, hide, embedded float, detach/reattach; center and concurrent splits not implemented |
| Open local project folders | PASS | Actual GTK picker |
| Inspect/manage authorized files | PASS | Project unit and native create/read/save; limited lazy enumeration, conservative symlinks, nonrecursive delete, no watcher |
| Create/edit local source | PASS | CodeMirror native save/undo/redo, multiple tabs |
| Python and Node interpreter sessions | PASS | Native interactive REPLs |
| Explicit local script execution | PASS | Python, Node and shell exited 0 |
| Workspace trust | PASS | Restricted launch denied; explicit trust; revocation terminates app-owned sessions |
| Remote pages cannot access local bridge | PASS | Guest lacks zero/require/process; wrong owner denied; existing isolation regressions |
| Native packaging | PARTIAL | Helper unpack/license/packaged launch verified; packaged PTY test qualification not yet verified |
| Existing browser and permission enforcement | PASS | Full regression CI at cb42bb3 |
| Regression tests | PASS | Full earlier CI and expanded native run; latest documentation revision check pending |
| SDK separation | PASS | No listener/credentials or SDK code |
| Documentation | PARTIAL | Current implementation, scope and provenance described; new docs-check rerun pending |

## Resource measurements

Expanded synthetic native fixture Electron working-set sum: browser only 513216 KiB (4 processes), project + Bash 769904 KiB (5 processes), six sessions 811388 KiB (5 processes). Electron metrics exclude external PTY helpers and shell/interpreter children. These are CI snapshots, not total memory or a physical Kali qualification. No claim of low-resource performance improvement.

## Implementation notes

Linux-only CPython stdlib controlling PTY backend, selected instead of introducing an unverified node-pty Electron ABI binary. System /usr/bin/python3 required; Node and additional shells optional. CodeMirror 6 lazy-loaded as bundled frontend. No production remote browser protocol, SDK implementation, unrestricted CDP or eval bridge. Native local programs run with user's OS privileges after explicit trust; not a sandbox. Root-scoped explorer uses Linux directory descriptors, O_NOFOLLOW, bounded reads, atomic replacement and conflicts. Same-user mutation races cannot be eliminated completely with this design; separately daemonized processes can escape session-based cleanup. No automatic command restoration. Up to six terminal sessions and 12 editor buffers; no LSP, recursive filesystem search, terminal split/center, multi-root or continuous file watcher. Terminal restore replays bounded ANSI output, not a full emulator state snapshot.

## Release gate

Phase 12 functional native development foundation passes the scoped desktop tests. Full packaged PTY qualification, final revision CI, physical Kali/AppImage testing and independent security review remain prerequisites to claiming full acceptance. Phase 13 design can use the documented boundary, but do not expose a protocol until the security and acceptance gates are addressed. No merge, rename, signing, release or SDK publication.
