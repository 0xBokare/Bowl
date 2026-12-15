# Zero Brouser

**Browse. Script. Automate. Investigate.**

Experimental open-source terminal-first browser by [0xBokare](https://github.com/0xBokare). Uses Electron WebContentsView for real Chromium rendering, a restricted command interface and CDP-based element discovery. Not yet a validated release.

## Run

Requires Node.js 22+, npm, desktop display and network access for dependency installation. Run `npm install` then `npm start`. `npm test` runs dependency-free core tests; `npm run lint` checks syntax; `npm run build` attempts unpacked packaging.

## Demo

Run `python3 -m http.server 8000 --bind 127.0.0.1 --directory demo` in a separate terminal. In Zero Terminal: `open http://127.0.0.1:8000`, `page scan`, `fill "Name" "Example User"`, `click "Submit"`, `extract text`. Type `help` for supported commands.

## Architecture

Local UI → restricted preload → sender-validated IPC → command dispatcher → tab controller / CDP → sandboxed Chromium. DOM and accessibility names are used for scan results. The current implementation covers top-level document only, with a 200-candidate cap; actions are synthetic DOM events, not universally compatible. Tabs share a persistent profile. Popups, downloads and permission requests are blocked. References are cleared on navigation; rescanning may reuse IDs, so never reuse old IDs after a scan.

## Status

Source foundation only; Electron dependency installation, desktop integration and packaging have not been verified in the authoring environment. Dependency versions are provisional until installation and security review. No scripting, workflows, extensions or security testing modules yet. See SECURITY.md and ROADMAP.md. Contributions via reviewed pull requests welcome. MIT.
