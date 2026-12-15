# Testing

Original CI run 49501946410 passed four unit cases and unpacked build. Phase 2 tests: reference scope, ambiguity, navigation, validation, permission denial, cancellation, timeout; Electron harness opens local HTTP fixture, checks rendering, input, extraction, stale IDs, tabs, private session, cooperative cancellation while waiting for a disabled element, and bounds. No successful execution claimed until candidate CI completes. `npm test`; `xvfb-run -a npm run test:desktop`. Cross-origin frames, malicious IPC attempts, actual resize geometry, trusted event details and real cancellation need further integration coverage.

CI run [49511645426](https://github.com/0xBokare/zero-brouser/actions/runs/49511645426) passed syntax checks and all 10 unit tests. Desktop launch failed before assertions: Chromium's SUID sandbox helper was not root-owned/mode 4755. Subsequent CI config prepares the helper on the disposable Linux runner; no sandbox-disabling flag is used. Packaging was skipped in that run.

Run 49511836972 passed the sandbox setup and all ten unit tests, then failed because Submit did not update the page result. Root cause not yet confirmed. Diagnostic run captures trusted events, target, coordinates, viewport, focus, view bounds and screenshot and retains the assertion using bounded condition polling. Audit reports are collected even when desktop tests fail.
