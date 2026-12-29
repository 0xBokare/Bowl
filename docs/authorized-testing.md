# Browser testing on public sites

Use a disposable profile without accounts or personal information. Run the public checks in the Field scripts across sites workflow. Bowl sandboxes web pages. Python and Node run as external Linux processes with your account privileges. The practice form checks edit public demonstration controls without submitting. Public availability, redirects and changing content can affect results. Inspect each PUBLIC_BROWSER_RESULT status before counting passes.

For a manual check, install the matching SDK wheel and npm tarball in a trusted project, copy tests/public/active.py and active.mjs there and open https://www.python.org/ in Bowl. Enable the local automation service and review each request for metadata and read-only DOM access. From your Linux terminal in that project run

```sh
bowl -a -s active.py --interpreter "$PWD/.venv/bin/python"
bowl -a -s active.mjs
```

Both should print www.python.org and 80. Repeat on https://playwright.dev/ and verify the changed hostname. The scripts verify that the DOM contains links and refuse other hosts. They never submit or print page content.

The standalone lab server has been removed. The desktop regression suite keeps its own isolated test inputs to reproduce denial, cancellation, stale references and cleanup. Its lab commands and test permissions are unavailable in ordinary sessions. The public run uses no local HTTP fixture. Browser communication with the SDK still uses a local socket.

## Reproduce the recording

Use the [development setup](script-runner.md) with a clean project, its .venv and node_modules. Copy the two active files from the browser repository’s tests/public folder. From Project open the folder, review the files and trust the folder only if you understand them. Enable the Automation Server in Settings. Open active.mjs and select **Run on active tab**. Check the origin and the metadata and DOM requests. Read the result in Output. The average uses three synthetic marks in the source. It is independent of the website.

The [field exercise](field-scripts.md) uses a different editor. Field scripts are limited to named controls. Run full Python or JavaScript files from Project or the operating system terminal.

The video workflow captures a disposable Linux desktop. Its test harness selects the folder and handles project trust, launch review and pairing for the expected origins. Normal users must review those requests. The public tests never enter credentials. The WhatsApp Web probe checks signed-out controls only and records no screen or login code.
