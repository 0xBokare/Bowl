# Browser experience and compatibility

## Audit before cleanup

Browser main e45b2af4ea11cd6692c1630db475ab38609c52ad and SDK main bf65bb307a57d0f5c1543355eaaf3ccd6c0dbab2 both have Alpha 1 releases. At inspection their six and two push checks respectively passed and neither had an open PR. These are baseline results only.

* The only product practice listener is src/main/onboarding-demo.cjs. The main process constructs it and registers shutdown, Help starts it via the demo open command and the command executor special-cases its navigation. The lint script and onboarding, desktop and scope tests refer to it. It uses built-in HTTP only. No separate dependency, startup service or profile migration is required.
* The top-level demo directory provides synthetic pages and a security fixture outside production sources. Desktop tests need those pages. SDK examples and qualification harnesses use local fixtures outside the installed clients. Keep those isolated from app packaging. Preserve the automation server, explicit pairing, local terminal, IPC, and ordinary localhost URLs.
* BrowserBar renders both menus as flex siblings. The actual page is a native WebContentsView. CSS stacking applies only within the renderer. The native layout calls an independent window floating and an embedded surface overlay. Split groups share overlay support.
* The settings store repairs missing providers from registry order. A valid saved Yandex value has no provenance flag. Preserve it.
* Electron 45.8.0 reports Chromium 156.0.8078.149 via process.versions.chrome in the installed runtime. The page creation path uses the Electron default UA without overrides and persist:zero or a unique private partition. The session gate denies unapproved permissions. No WhatsApp response, cookies, site console, feature test or request trace from the affected machine is available. Electron and app tokens are a compatibility hypothesis. No evidence here establishes an obsolete engine or justifies relaxing protections.
