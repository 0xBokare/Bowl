# Troubleshooting

If a reference is stale, scan again. For ambiguous names use candidate ID. If an element is obscured, manually reposition the page. Stop requests abort at safe checkpoints; already dispatched operations cannot be undone. If CDP detaches, rescan. If CI packaging fails, inspect logs rather than disabling sandbox or certificate validation.

On CI, Electron 42 downloads its binary lazily. Prepare the official Electron binary and Linux sandbox helper before launch; the CI runner sets required ownership and mode on the helper, not on the browser itself. Never run the browser as root or use --no-sandbox. On a personal machine follow distribution-specific sandbox setup guidance.

If the Submit regression fails, inspect test-diagnostics/submit.json and page.png. Prior runs show no pointer events even with correct DOM hit test. Do not replace native input with synthetic clicks or disable sandboxing.
