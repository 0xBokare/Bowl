# Phase 13 acceptance record

Base: 12175a6a1adfd96a43c88cde6263c1a793ac1533, Phase 12.2 push 50057918934 / PR 50057927251 / native 50057918836 all passed. Draft stacked [PR #18](https://github.com/0xBokare/zero-brouser/pull/18). No SDK repository changes.

Verified Phase 13 checkpoint 3aae7a4398172ceb04a34605bc48389abb100a3f: [native run 50071359080](https://github.com/0xBokare/zero-brouser/actions/runs/50071359080), 5/5 protocol tests, 8/8 actual Electron stages, Python and Node through actual native PTY; [Phase 12 regression 50071358697](https://github.com/0xBokare/zero-brouser/actions/runs/50071358697) passed. Native evidence artifact 17123354190. Two CPU affinity, 15984 MiB runner RAM (not physical 8GB cap). 8 metadata reads 13.3203 ms; multi-client p50 0.374101 ms / p95 1.249493 ms (8 samples), main CPU 3725 us; Electron working sets 536396 KiB disabled, 717716 enabled, 732296 one client, 808740 multiple, 827928 after cleanup (not isolated overhead or leak proof). Native denied/cancelled/disconnected writes checked against unchanged fixture submission count.

Earlier general full CI 1d653afca50d6ed07c2f2b0796641e0cfbd53205 run 50069662219 passed, including retrieved artifact verification; later 9ef3613e008d1c9b54ceef7c5ab176b779cbc4a9 run 50070578009 passed. Neither is a packaged protocol acceptance result. At 3aae7a4 full push 50071358738 and PR 50071369969 failed virtual printer preflight; historical Phase 8 additionally lacked renderer build after preflight failure. Do not treat failed or skipped jobs as passed. Subsequent correction separates package test dependencies from printer setup and adds independent packaged protocol job. Final exact-head status must be checked in Actions, not inferred from previous checkpoints.

| Criterion | Status at verified native checkpoint |
|---|---|
| Real local protocol / opt-in / pairing / scoped capability | PASS |
| Python and Node actual browser and PTY | PASS |
| Metadata/discovery/reviewed fill/click/visible wait/extraction | PASS |
| Same-origin navigation and scope invalidation | PASS |
| Full proposed method and event matrix | PARTIAL |
| Cancellation / revocation / expiry / duplicate IDs / malformed frames | PASS (covered cases) |
| Negative security matrix and actual side-effect checks | PARTIAL; further crash and abuse testing needed |
| Private/remote guest isolation | PASS (covered cases) |
| Packaged protocol qualification | NOT TESTED at this checkpoint |
| Performance / prolonged protocol stability | PARTIAL |
| Phase 12 native regression | PASS |
| Final exact-head push/PR all jobs | PARTIAL |
| SDK conformance and publication | DEFERRED Phase 14 |
| Physical Kali / independent security and accessibility / release | BLOCKED pending separate verification and authorization |

## Phase 13 final baseline (verified before Phase 13.1)

Revision 6ab47ba6875732191fcb67047d3b790b78933fa3: full push [50073276682](https://github.com/0xBokare/zero-brouser/actions/runs/50073276682), full PR [50073293154](https://github.com/0xBokare/zero-brouser/actions/runs/50073293154), native/packaged push 50073276835 and PR 50073293471 all passed. 221/223 automated tests (two skips), zero reported npm audit vulnerabilities. Retrieved push AppImage SHA-256 181a76434f632af9d07f5cfe607ee76fe569d3917cf9d91d64bf5e7d0d65f99a; independent PR build 773cad9be67ba4b45754bbd12bf942840bcfa22168a90448cfb488333f93d216. Dedicated packaged candidate was a separate build. Earlier pending records are historical. Physical and independent gates remain open.
