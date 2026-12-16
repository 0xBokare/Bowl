# Clipboard behavior

Use ordinary Ctrl+C/X/V/A for editable browser/omnibox fields and page selection. Native context menus target the originating WebContents. Ctrl+Shift+C/V/A in Zero Terminal copies selected sanitized text, pastes bounded text, and selects output. Ctrl+C remains cancellation while an operation is active; an idle selection can be copied. Inspector Copy copies a reference; DOM structure Copy copies bounded tag-only rows. Workflow/script editors are ordinary trusted inputs.

The trusted clipboard IPC requires exact sender/frame and focused WebContents. Terminal paste is capped at 4096 characters; copy is validated and sanitized. No clipboard contents are written to diagnostics. Website clipboard permissions remain denied; OS-native user editing is distinct from granting JavaScript clipboard APIs. Linux CLIPBOARD and PRIMARY selections are not interchangeable; use explicit copy/paste for CLIPBOARD.

Native X11 tests reproduce the earlier missing paste; explicit focused native dispatch and deferred selection handling produced successful paste and selection. Copy remained failing despite a selected, focused input and observed keyDown in CI 49742345447/49742353112. The later attempt restores Chromium default handling for page copy/cut rather than adding broad permissions. Qualification retains exact byte comparisons and reports failures. Physical Kali and Wayland causes remain unconfirmed. Do not claim a complete clipboard fix before all native checks pass.


Follow-up at 722e4a0: push run 49743437576 passed all three repeated page paste/select/copy/cut cycles, omnibox byte comparisons, inspector and DOM copy, and terminal copy. Awaiting clipboard operations and validating the read result fixed the observed CI non-string boundary; no website permission was granted. Other desktop/layout checks on that revision failed, so it is not a release candidate.
