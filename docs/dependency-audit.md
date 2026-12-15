# Dependency audit (15 December 2026)

The checksum-verified lockfile from run 49511836972 was committed at 55f6ae776c08a183bfca0a6f0d3a70c7168c8cff. Its SHA-256 is 4606e265a32931618cf932a19564856e15c7a9e3165c27be523f460bfdd37535. Electron 42.11.18 and electron-builder 26.18.0 are pinned by it. npm ci succeeded in run 49514613470.

Full audit: 12 affected package entries (11 moderate, 1 high); production-only audit: 0. All 284 non-root entries are marked dev in the lock. The complete audit reports are in the [diagnostics artifact](https://github.com/0xBokare/zero-brouser/actions/runs/49514613470/artifacts/16865707802).

- tar 7.5.24 is pulled by app-builder-lib (^7.5.7) and node-gyp (^7.5.4). Archive containment, PAX metadata and deadlock advisories include GHSA-mhqm-9wj8-w7r4, GHSA-25mm-r35j-6hgm and GHSA-mpg7-vg3p-wc3m; reported fixed range starts at 8.0.0. A major transitive change needs compatibility tests.
- glob 7.2.3: ignore pattern bypass (GHSA-c6wh-w8c3-cv3g), through @electron/asar and rimraf.
- minimatch: amplification DoS (GHSA-g3hv-75wg-m249) and escaping mismatch (GHSA-c859-jr93-m5j4), through app-builder-lib and @electron/universal.
- Other affected entries: @electron/asar, @electron/universal, app-builder-lib, dmg-builder, electron-builder, electron-builder-squirrel-windows, electron-winstaller, rimraf and temp. These are dependency-chain findings, not twelve independent exploit mechanisms.

npm suggests a breaking electron-builder downgrade to 24.13.3 for several findings; this is not a validated compatible fix. Do not run npm audit fix --force. Use reviewed source and trusted packaging inputs, isolate builders, and test compatible upstream fixes. These build-time findings still matter. Production audit does not assess Electron's bundled Chromium. Electron 42 is EOL (https://releases.electronjs.org/release/v45.0.0); migrate to a currently supported stable version (45.7.0 as of review) in a separately validated change. Electron-builder AppImage documentation warns that legacy tooling can inject --no-sandbox; inspect generated launchers and do not distribute a build that does so. No release until security review and desktop verification are complete.

A separate read-only CI workflow generates and tests a 45.7.0 candidate lock without silently changing the reviewed branch lock. It runs the same Electron desktop harness. Adoption requires passing tests and reviewing its generated lockfile.

Electron 45.7.0 candidate passed all source and desktop tests and unpacked build in run 49516792766. The downloaded tested artifact 16867321418 exactly matched the prior reviewed package and lock SHA-256 values. Runtime/lock adopted at 553e5ddd31467f8ea264b8e1f39b3a59d4d09c56; new normal CI verifies npm ci and collects fresh audit output. The earlier 42 runtime is no longer the branch dependency. Packaging commands now disable implicit publishing, not sandboxing.

Normal CI run 49517488850 confirmed the same 12 development/build-chain audit findings and zero production npm findings on the committed Electron 45.7.0 lock. Its sandboxed unpacked launch passed. The upstream AppImage launcher contained automatic sandbox bypass logic, so the artifact was refused. A reviewed fail-closed launcher and Type-2 repack step now replace it; CI launch validation is required before distributing it.

Final run [49518072925](https://github.com/0xBokare/zero-brouser/actions/runs/49518072925) passed all required checks with the committed runtime/lock and preserved audit reports in [diagnostics](https://github.com/0xBokare/zero-brouser/actions/runs/49518072925/artifacts/16867671994). The audit still reports 11 moderate and 1 high build/development package entries, zero production npm findings. The rebuilt launcher inspection and extracted package launch passed. Unresolved build-chain advisories remain documented risks, not a clean security bill of health.
