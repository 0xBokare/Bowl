# Investigating a Web Application with Bowl Developer Tools

Use a temporary normal profile. Run `node demo/diagnostics.cjs` from the browser checkout and open http://127.0.0.1:8766/ in Bowl. Everything stays on loopback. The second input deliberately lacks a label.

1. Open Network, start capture, then reload. Generate requests. Filter by status, inspect the redirect and compare the slow request in the waterfall with the image. A cache hit depends on Chromium.
2. Open Diagnostics and select Observe. Generate requests again and raise the test exception. Refresh document. Console shows categories without messages. Look in Timeline for grouped events. Pausing display leaves observation active.
3. In Performance, start sampling, compare the navigation timings with memory samples, then pause. Missing timings mean unavailable. Process figures may include other windows.
4. Open Security to review policies. Use the existing Security cookie command, then refresh Diagnostics to see attribute flags. Inspect Privacy, Application and Accessibility. The loopback page uses HTTP so certificate information should be unavailable. Following the report-only link creates a fresh document requiring fresh observations.
5. Select Reports, choose sections and preview. Inspect all fields including origins. Choose a format and export to a new local file within one minute. Review again following any change.
6. Stop observation and Network. Run `performance stop`, `diagnostics status`, `network clear` in Bowl's console. Verify observation and sampling are inactive. Close the tab, quit the temporary profile and stop the lab with Ctrl+C.

See the [command reference](reference/terminal-commands.md). These are Bowl commands. Shell commands belong in System Terminal. Workspace placement changes may remount panels. Save drafts before detaching and verify collection state after any move.
