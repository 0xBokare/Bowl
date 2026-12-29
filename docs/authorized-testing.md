# Browser testing on public sites

Use a disposable profile without accounts or personal information. Run the public checks in the Field scripts across sites workflow. Browser navigation, the Project panel and external Python and Node processes run in sandboxed Electron on Linux. The practice form checks edit public demonstration controls without submitting. Public availability, redirects and changing content can affect results. Inspect each PUBLIC_BROWSER_RESULT status before counting passes.

For a manual check, install the matching SDK wheel and npm tarball in a trusted project, copy tests/public/active.py and active.mjs there and open https://www.python.org/ in Bowl. Enable the local automation service and review each request for metadata and read-only DOM access. From your Linux terminal in that project run

```sh
bowl -a -s active.py --interpreter "$PWD/.venv/bin/python"
bowl -a -s active.mjs
```

Both should print www.python.org and 80. Repeat on https://playwright.dev/ and verify the changed hostname. The scripts verify that the DOM contains links and refuse other hosts. They never submit or print page content.

The standalone lab server has been removed. The desktop regression suite keeps its own isolated test inputs to reproduce denial, cancellation, stale references and cleanup. Its lab commands and test permissions are unavailable in ordinary sessions. The public run uses no local HTTP fixture. Browser communication with the SDK still uses a local socket.
