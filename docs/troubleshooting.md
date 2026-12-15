# Troubleshooting

If a reference is stale, scan again. For ambiguous names use candidate ID. If an element is obscured, manually reposition the page. Stop requests abort at safe checkpoints; already dispatched operations cannot be undone. If CDP detaches, rescan. If CI packaging fails, inspect logs rather than disabling sandbox or certificate validation.

On CI, the pinned Electron 45.7.0 binary is installed before tests. Prepare the official Electron binary and Linux sandbox helper before launch; the CI runner sets required ownership and mode on the helper, not on the browser itself. Never run the browser as root or use --no-sandbox. On a personal machine follow distribution-specific sandbox setup guidance.

If the Submit regression fails, inspect test-diagnostics/submit.json and page.png. Historical runs showed no pointer events despite a correct DOM hit test. Run 49518072925 verified trusted click delivery after switching to compositor mouse taps and explicit CDP mouse pairs. Do not replace native input with synthetic clicks or disable sandboxing.

If AppImage launch fails due to FUSE or sandbox initialization, use a distribution-supported environment or source build. Do not disable the sandbox. The packaging step uses squashfs-tools and replaces the upstream automatic sandbox fallback; its extracted launch passed in CI, not every mounted-FUSE environment.
