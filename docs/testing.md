# Testing

Original CI run 49501946410 passed four unit cases and unpacked build. Phase 2 tests: reference scope, ambiguity, navigation, validation, permission denial, cancellation, timeout; Electron harness opens local HTTP fixture, checks rendering, input, extraction, stale IDs, tabs, private session and bounds. No successful execution claimed until candidate CI completes. `npm test`; `xvfb-run -a npm run test:desktop`. Cross-origin frames, malicious IPC attempts, actual resize geometry, trusted event details and real cancellation need further integration coverage.
