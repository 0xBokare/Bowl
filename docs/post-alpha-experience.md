# Browser experience and compatibility

## Audit before cleanup

Browser main e45b2af4ea11cd6692c1630db475ab38609c52ad and SDK main bf65bb307a57d0f5c1543355eaaf3ccd6c0dbab2 both have Alpha 1 releases. At inspection their six and two push checks respectively passed and neither had an open PR. These are baseline results only.

* The only product practice listener is src/main/onboarding-demo.cjs. The main process constructs it and registers shutdown, Help starts it via the demo open command and the command executor special-cases its navigation. The lint script and onboarding, desktop and scope tests refer to it. It uses built-in HTTP only. No separate dependency, startup service or profile migration is required.
* The top-level demo directory provides synthetic pages and a security fixture outside production sources. Desktop tests need those pages. SDK examples and qualification harnesses use local fixtures outside the installed clients. Keep those isolated from app packaging. Preserve the automation server, explicit pairing, local terminal, IPC, and ordinary localhost URLs.
* BrowserBar renders both menus as flex siblings. The actual page is a native WebContentsView. CSS stacking applies only within the renderer. The native layout calls an independent window floating and an embedded surface overlay. Split groups share overlay support.
* The settings store repairs missing providers from registry order. A valid saved Yandex value has no provenance flag. Preserve it.
* Electron 45.8.0 reports Chromium 156.0.8078.149 via process.versions.chrome in the installed runtime. The page creation path uses the Electron default UA without overrides and persist:zero or a unique private partition. The session gate denies unapproved permissions. No WhatsApp response, cookies, site console, feature test or request trace from the affected machine is available. Electron and app tokens are a compatibility hypothesis. No evidence here establishes an obsolete engine or justifies relaxing protections.

## Changes for users and developers

These changes target post-alpha source. The published Alpha 1 tag, downloads and historical evidence remain unchanged. See [New Tab and search](search-engines.md), [Browser Identity](settings.md), [download safety](download-manager.md), [extensions](extension-manager.md) and [tool placement](workspace-layout.md).

The browser creates the toolbar view only on demand. Its preload exposes a narrow panel interface. A page has no bridge. A panel cannot request arbitrary console commands or specify file paths. Only the current panel may send requests. Execution requires a prepared one-use extension command and the original document. The main process removes the view on focus loss or resize. Downloads uses a browser-owned tab marker cleared on navigation. Browser actions and SDK automation retain their existing authorization checks.

The SDK protocol stays at experimental v1. The schema digest remains `3db4d35893d404ff33de5c55bf32aa4d868ba0152d254958e4a28a57280d20ab`. The compatibility job checks out the audited SDK revision and compares generated browser contracts before native integration. It does not move the SDK release pin. Use explicit local pairing with disposable test data only.

## Kali Linux physical checklist

Target Linux x86-64 on the i3-4130 with 8 GB RAM. Use the candidate matching the exact CI commit. Download the **internal-release-candidate** artifact from the CI run and extract it into an empty folder. Close other Bowl instances. From that folder, use a temporary profile as an ordinary user.

```bash
set -eu
sha256sum -c SHA256SUMS
image=$(find . -maxdepth 1 -type f -name '*.AppImage' -print -quit)
test -n "$image"
chmod u+x "$image"
profile=$(mktemp -d)
printf 'Test profile %s\n' "$profile"
"$image" --user-data-dir="$profile"
```

1. Verify one clean tab and address focus, no panels or practice listener. Search for a phrase with spaces and non-ASCII characters. Change provider. Relaunch with the same temporary profile to check persistence. Enable restore separately.
2. At 1024×768, 1280×720, 1366×768 and 1920×1080, maximize, enter fullscreen, then restore. Reach the last setting by keyboard and wheel. Check both themes, history, bookmarks, console, terminal and split groups. Detach, dock and verify drafts.
3. Open a long page served by your own loopback server. Scroll halfway. Toggle each menu repeatedly and dismiss with Escape and outside clicks. Check scroll position and content size. Pin and unpin an extension. Confirm its reviewed origin before a test action. Verify a private tab denies access.
4. Download synthetic text and image files. Check progress, cancellation, pause where supported, search, folder and explicit open. Remove history and check the actual files survive. Check private transfers stay in their originating tab.
5. In Settings → Privacy and security, compare the active UA with your own local request log and page navigator values. Change to a synthetic custom value, open a new tab, then a private tab. Reset. Compare redirects and client hints without altering security settings.
6. With the default identity, visit WhatsApp Web, Google, GitHub, DuckDuckGo, YouTube, Microsoft and a browser feature test. Record the engine, profile, final origin and any compatibility warning. For WhatsApp stop at the login screen. Never share QR codes, cookies, full network logs or account data.
7. Record startup, idle memory, CPU, tab switching and popup latency on the same machine for the released and candidate builds using separate clean profiles. Record actual observations and any regressions before release.
