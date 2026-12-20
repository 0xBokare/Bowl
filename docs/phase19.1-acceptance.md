# Browser interface acceptance

The engineering record is [Phase 19.1 progress](phase19.1-progress.md). Use the commit-specific checks on [draft PR 27](https://github.com/0xBokare/zero-brouser/pull/27) and [the SDK branch](https://github.com/0xBokare/0xOwl-SDK/tree/phase-19.1/browser-ui-compatibility). Compare the release manifest sourceRevision and SDK protocol pin before testing.

## Reproduction

Use Node 22, the locked dependencies and a non-root sandboxed Linux desktop. Run `npm ci`, `npm run typecheck`, `npm test`, `npm run renderer:build` and `node scripts/docs-check.cjs`. CI installs its X11 dependencies and launches `tests/phase191-ui.cjs` with Electron, Openbox and a temporary profile. The stabilization-diagnostics artifact contains the phase191 directory with native captures and probe.json. The smoke probe uses loopback only. Search URL tests do not send real queries.

The images below are original source-build captures from [ba2fe70](https://github.com/0xBokare/zero-brouser/actions/runs/50636742317), before subsequent fixes to Settings and menu actions. Compare with the final run before accepting changes.

![Light new tab](assets/phase191/home-1024.png)
![Dark new tab](assets/phase191/home-dark.png)

## Acceptance checks

- PASS locally for 20 focused navigation, editing and settings cases including retained providers, fallback, Unicode encoding and blocked inputs.
- Check fresh and saved choices with all providers. Change the homepage, restart, confirm the choice, then reset search independently.
- Inspect the full and compact [Settings matrix](settings.md), extension entry, library rows, private browsing, navigation failure recovery and context menus. Test pairing in a dock, expand deliberately and confirm a hidden target stays unauthorized.
- Compare 1024×768, 1280×720, 1366×768 and 1920×1080, including window controls and scroll behavior. Verify focus and both desktop color schemes.
- Compare performance.json and phase8-layout-memory.json to the same workload on 5a8c995. Probe timings include IPC and condition sampling. They are observations on a hosted runner. Use the hardware checklist for physical claims.
- MANUAL VERIFICATION REQUIRED for physical Kali, desktop integration, assistive technology and independent review. Do not use a normal profile for destructive checks.

## Boundaries

The portable build uses one main window, private tabs, a bounded library and in-session pins. Downloads expands in place. Shell destinations have no independent web history, reload lifecycle or remote API. Search and command screening is conservative. No arbitrary provider templates, password vault, autofill, cloud account, OS registration or translation service. Camera, microphone and geolocation remain blocked. See [design system](design-system.md) and [browser interface](browser-interface.md).

## Qualification history

Native Electron and both packaged forms passed automation on [88d73ef](https://github.com/0xBokare/zero-brouser/actions/runs/50638105933). The [visual run](https://github.com/0xBokare/zero-brouser/actions/runs/50638105984) exposed a new Markdown screenshot inside the independently rendered logo header. The launch capture now belongs to Overview. The existing single-logo expectation, offline asset policy and capture assertions remain intact. Recheck the final commit separately.
