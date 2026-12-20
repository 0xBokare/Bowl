# Phase 19.1 implementation record

## A · Audit

Browser 5a8c995 and SDK 914bed0 matched upstream before branching. Existing native WebContentsView renders above shell HTML. Use trusted React surfaces and native menus for overlays. Keep Settings in the existing protected main-only layout and route categories inside the shell. Do not expose a privileged scheme. BrowserBar owns local suggestions and address input, App owns page bounds, tool visibility and theme, main owns validated persistence. Split URL decisions, new tab and preference navigation into independently tested modules. Existing settings do not record whether DuckDuckGo was selected manually. Preserve all valid saved providers. Existing tab dragging, site information, dialogs, typed IPC and profile tests remain authoritative.

Reference review on 20 December 2026 used [desktop shortcuts](https://support.google.com/chrome/answer/157179?hl=en), [new tab behavior](https://support.google.com/chrome/answer/11032183?hl=en) and [published design examples](https://blog.google/products-and-platforms/products/chrome/google-chrome-new-features-redesign-2023/). Adopt compact tabs, a single rounded location field, locally customizable shortcuts, searchable settings and familiar navigation. Keep Bowl assets and Graphite tools.

- [x] A · Audit
- [x] B–E · Tokens, themes, toolbar, search and new tab
- [ ] F–J · Settings, menus, library and permission surfaces
- [ ] K–M · Developer consistency, keyboard access, privacy and migration
- [ ] N–O · Native inspection, compatibility, packaging and final runs

Resume on phase-19.1/browser-ui-redesign and phase-19.1/browser-ui-compatibility. Repin the SDK after the browser head settles. Check Actions for each exact commit.

## B–E

Implemented shared provider routing, Yandex fresh defaults, safe saved-provider migration, system theme following, compact chrome, local editable shortcuts, an optional Home button and bookmarks bar. The legacy unpackaged prototype no longer sends searches. Typecheck and all 12 navigation and settings tests passed. Verify packaged surfaces and SDK navigation next.

## F

Added 18 searchable categories, local category history, validated settings routes, immediate toggles, system as the fresh-profile theme and explicit preference reset. Existing theme selections remain fixed. System registration, cloud services and credential storage stay unavailable. Typecheck and renderer build passed before native qualification.

## G–M

Added scoped native tab menus, pinning, deferred duplication, confirmed close groups, local tab suggestions, additional shortcuts, category navigation, a searchable library, folder labels and bounded selection changes. Library IPC keeps the main-only caller and private-tab checks. The 17 focused tests passed. Typecheck passed. The SDK is unchanged except for required compatibility metadata and CI filters. Remaining work includes native screenshots, packaging and evidence review.

## Native follow-up and recovery

- e15f363 audit, 28ab905 provider and chrome migration, 36a495c preferences, 287774c native tab and library actions.
- ba2fe70 added the native probe. The initial captures showed a stale route after dismissing Settings. Full-page Settings obscured reviewed targets and prevented pairing.
- 05a558e added extension shortcuts and restored the visible target for pairing. A remount then undid manual expansion. The packaged Diagnostics test and native Automation navigation caught it.
- c1a643e separated docked pairing from explicit expansion, restored the actual URL, added non-editable selection review and failed-load recovery. The native automation job passed. The final probe adds interaction measurements. Twenty local focused tests passed.
- F–M have the scope and exclusions in [acceptance](phase19.1-acceptance.md). Check final browser Actions, verify the SDK pin, then verify packaged evidence, archive checksums and physical behavior. Use the draft PR bodies for final revision-specific results. Avoid another pin change for reporting alone.
