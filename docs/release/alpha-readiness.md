# Internal alpha scope · 0.0.1

Feature freeze covers correctness, reliability and qualification. Protocol v1 remains experimental. A working implementation is distinct from a passing run. Use the [candidate register](current-candidate.md) for the exact tested revision. No public distribution is approved.

| Area | Frozen capability | Qualification and limit |
| --- | --- | --- |
| Everyday browsing | HTTP(S), back, forward, stop, hard reload, find, zoom, print, PDF | Browser-native and TLS fixtures. Physical printer review required. |
| Tabs | Close, reorder, duplicate, pin, reopen eligible roots, switch and local search | 24 maximum. Up to ten safe roots on opt-in restore. No independent secondary window. |
| Private tabs | Isolated sessions, no restore or saved browsing history | Local downloads can persist. No anonymity claim. |
| Address and search | Local suggestions and explicit submission, Yandex fresh default, Google, Bing and DuckDuckGo | Navigation tests, multilingual URL construction, no network typeahead. |
| History and bookmarks | Filter, group, edit and delete entries | Bounded profile library. No cloud sync. |
| Downloads and files | Prompt, progress, cancellation, folder, remove records | Local HTTP fixtures. Never open transferred files automatically. No general file execution command. |
| Settings | 18 searchable categories, themes, startup and appearance | [Category matrix](../settings.md). Unsupported features remain explanatory. |
| Site permissions | Origin-bound decisions, manual clearing | Camera, microphone and geolocation disabled. |
| Terminal | Bash, optional shells, interpreters, PTY and placements | Native host parity lane. Runs as the desktop user. |
| Project and editor | Trusted local folder, save, external changes, scripting | Disposable native fixture. Project trust has real OS consequences. |
| DOM Inspector | Bounded tree, picker, styles, locators and extraction | Experimental. No closed shadow or arbitrary cross-origin access. |
| Automation Studio | Visual or JSON programs, recorder, bounded flow and checkpoints | Experimental. Review edits before execution. No promise of crash recovery of unsaved drafts. |
| Extension Studio | Nine declarative examples, review, install, configuration, rollback | Experimental. No executable packages, background updates or marketplace. |
| Network and diagnostics | Opt-in waterfall, metrics, warnings and reviewed reports | Bounded, redacted metadata. No packet or body capture. |
| Security workspace | Passive site policy, cookie attributes and storage observations | No active probes or assurance of security or accessibility. |
| Python SDK | Local wheel and sdist, explicit pairing, DOM and workflow calls | Installed and source client qualification. Experimental. |
| JavaScript and TypeScript | Node ESM package, declarations, events, cancellation | Local package installation and compiled examples. Experimental. |

## Priority register

| Priority and component | Reproduction and evidence | Impact and action | Verification |
| --- | --- | --- | --- |
| P0 release authorization | Compare signoffs with [checklist](physical-acceptance.md) | Hold distribution until independent decisions and hardware acceptance | Maintainer gate, open |
| P1 profile integrity | Start with unsupported settings or malformed library, then browse or save | Earlier fallback could replace records or resume history. Preserve bytes, warn, pause recording | alpha.test.cjs repeated open, write denial, symlink and interrupted file cases |
| P1 Settings | Edit homepage then change provider before Save | Earlier refresh discarded pending edits. Separate draft and report failure | Manually combine edits, restart with disposable profile |
| P2 stale data | Switch tabs as library fetches settle | Ignore superseded responses and avoid intermediate loading reads | Local browsing probe and private isolation tests |
| P2 resource retention | Compare settled memory and listener counts in 30 and 60 minute runs | Phase 19.1 ended at 324 listeners vs 282 previously. Investigate lifetime before attributing growth | Compare warm, ordinary idle and post-collection separately |
| P2 restoration | Pin an eligible root then restore | Pin previously lost. Store validated positions after exclusions | alpha.test.cjs and session probe |
| P3 desktop appearance | Resize settings, dock tools and scale desktop | Verify scroll, overflow and focus under actual window manager | Manual |
| Deferred devices | Request camera, microphone or location | Existing alpha policy denies access | Session permission tests |
| Limited windows | Request another main window | Global current tab, layout, sender, shutdown, SDK and grant identity need partitioning first. Keep one window and private tabs | No misleading New Window command |
| Independent review | Inspect release inventory | Security, assistive technology, naming, licensing and provenance remain external | Record reviewers and exact hashes before approval |

## Defensive boundary

Check sandbox and context isolation on shells, guests and detached tools. Preload exposes typed commands. Main handlers check sender and target context. A library entry, selected text or extension file never grants execution. Clipboard and files require user action. Keep project execution separate from page authority. Navigation expires scoped DOM handles. Pairing and grants are local and revocable. Inspect permission, secret redaction, export and cleanup assertions alongside native results. Never collect live personal profiles or credentials for issue reports.

Consult the lockfile, package SBOM, runtime notices, renderer inventories, npm production and full audit, Python dependency audit, native inventory and SDK package manifests together. Registry responses are time-specific observations only. Require a fresh advisory review before distribution. Application naming, package scopes, third-party licenses and top-view logo provenance need independent approval.
