# Zero Brouser

**Browse. Script. Automate. Investigate.**

Experimental open-source Chromium browser by [0xBokare](https://github.com/0xBokare). Phase 2 candidate, not a stable release.

## Start

Node.js 22+, npm and a Linux desktop required. Run `npm ci` then `npm start`. Start the fixture with `python3 -m http.server 8000 --bind 127.0.0.1 --directory demo`. In Zero Terminal: `open http://127.0.0.1:8000`, `page scan`, `fill "Name" "Example User"`, `click "Submit"`, `extract text`. Type `help` for the current registry.

## Architecture

UI → restricted preload → sender-checked IPC → registry/executor → tab controller / isolated-world CDP → sandboxed Chromium. References are tab/document/scan scoped and never reused within a session. Scans return metadata and ambiguous matches rather than guessing. Native input dispatch is limited to supported top-level elements. External mutations ask for approval. Private tabs use separate in-memory partitions. The inspector is a scan snapshot, not live DOM monitoring.

## Validation

The original commit a313274ec1af1622100a5b43253746f26b2224f2 passed npm install, syntax checking, unit tests and unpacked packaging in [CI run 1](https://github.com/0xBokare/zero-brouser/actions/runs/49501946410). Phase 2 introduces additional unit tests and a real Electron local fixture harness; results must be checked on its own CI run. Run `npm run lint`, `npm test`, `xvfb-run -a npm run test:desktop`, `npm run build`, `npm run package:linux`. AppImage artifact is uploaded only after all required steps succeed. A reviewed lockfile is now committed; see Phase 2.1 notes.

See docs/ and SECURITY.md for limitations. MIT.

## Phase 2.1 status

Use `npm ci` with the committed reviewed lockfile. Diagnostic reproduction confirmed missing pointer events, not merely delayed submission. See docs/testing.md and docs/dependency-audit.md. The Submit and expanded desktop harness pass on Electron 45.7.0 and the former Electron 42 runtime. The supported runtime is pinned; final packaging and committed-runtime CI remain under validation. Build commands disable automatic publishing; no stable release. Linux AppImage packaging requires squashfs-tools and uses a reviewed launcher that never disables Chromium's sandbox. CI tests the actual extracted package. Never launch with sandbox-disabling flags. No stable release.
