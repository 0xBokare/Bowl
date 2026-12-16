# Phase 9 — 0xBrowser

Status: draft, partial acceptance. Base fa3a8c674cc3d5ca7c31ddd07b7d50b52220ecfc (Phase 8 push 49747129955 and PR 49747138323 succeeded). Version 0.0.1. No merge, release, tag or repository rename.

## Implemented
- Browser title, new tab, toolbar, About/Help, menu, floating tool titles, workspace headings, onboarding, approval and export text, terminal prompt, original SVG variants, deterministic raster generation, favicon, Linux launcher and AppImage name.
- Public npm name 0xbrowser, runtime display name 0xBrowser; retain bootstrap productName aliases, executable, desktop ID, profile paths, storage filenames, IPC, extension identifiers and workflow formats. No automatic profile copy or deletion. See rebranding-migration.md.
- Native repeated floating terminal clipboard, focused workflow/script editor paste/copy, denied background paste; additional genuine screenshot capture.
- Actual Phase 8 source profile upgrade and backup rollback harness. Tracked branding inventory script emits categorized JSON in CI diagnostics. Manual classification of residual references and generated artifact review remain required.
- Automation: retain existing reviewed declarative execution and bounded focus/hover/scroll sessions. Arbitrary clicking/typing/keys remain independently reviewed. No authorization expansion.

## Qualified intermediate revision
38aff8d1eb3631b870e85284da56c804e705f123: 144/144 unit tests, nine native stages, actual Phase 8 source profile upgrade and offline rollback, historical desktop suite, TLS, build, sandboxed unpacked/extracted launches, SBOM and retrieved artifact checksum verified. This revision precedes npm/runtime rename and later packaging refinements.

- [Push CI](https://github.com/0xBokare/zero-brouser/actions/runs/49758559139) / [PR CI](https://github.com/0xBokare/zero-brouser/actions/runs/49758572164)
- [AppImage](https://github.com/0xBokare/zero-brouser/actions/runs/49758559139/artifacts/16980092074) / [Complete candidate](https://github.com/0xBokare/zero-brouser/actions/runs/49758559139/artifacts/16980406057)
- [Phase 8 screenshots](https://github.com/0xBokare/zero-brouser/actions/runs/49747129955/artifacts/16974378045) / [Phase 9 screenshots](https://github.com/0xBokare/zero-brouser/actions/runs/49758559139/artifacts/16980107881)
- AppImage: 127547896 bytes; SHA-256 34ad675a380f4b53d5e5ca7b8c9d5043f400e51ca54954eecd1f8b38d3aa1f00. Unsigned; no release attestation. CI retrieval verified; no separate local download/visual inspection performed by the agent.

## Performance (CI only)
Phase 8 final push: AMD EPYC 7763, 4 logical CPUs, 15984 MiB. Phase 9 intermediate push: Xeon 6975P-C, 4 logical CPUs, 15702 MiB. Different runners/kernels; no causal improvement or physical-device claim.

| Mode (aggregate working set KiB) | Phase 8 | Phase 9 |
|---|---:|---:|
| Browser only | 704392 | 703084 |
| Docked workspace | 736812 | 731880 |
| Docked terminal | 765372 | 760256 |
| Floating workspace | 894116 | 891556 |
| Floating terminal | 906292 | 901960 |
| Both floating | 1038372 | 1034164 |
| Tools closed | 767388 | 760844 |

Two startup samples 538/500 ms vs 404/385 ms; shutdown 45/44 vs 32/35 ms. Median 500-element scan 239.010 vs 132.935 ms; 100-row extraction 5.975 vs 4.175 ms; workflow 5.73 vs 4.41 ms; repeated navigation 21.635 vs 15.23 ms. Cold/warm attribution and physical-device measurements remain unverified.

## Later CI findings
- 2ef230e: npm regenerated root lock metadata field ordering; fixed using generated delta in b9f384c. Downstream native setup skipped on failed gate.
- b9f384c: both native historical desktop runs reported a primary geometry-persistence timing race during secondary-instance file comparison. 3e14359 synchronizes on the actual visible primary terminal and saved bounds before the unchanged exact comparison. Fresh qualification required.
- Later head adds full identity handling, generated export labels, icon installation and audit. Never transfer earlier passing evidence to a later SHA.

## Remaining gates
Latest-head push/PR CI, packaged default profile compatibility and real maintainer data backup test, full screenshot/branding manual audit, native context menu/non-editable webpage selection/dataset clipboard, physical Kali X11/Wayland/FUSE/dragging/accessibility and equivalent workload performance, independent security review and authorized stacked integration. No unrestricted scripting or automation. See known-issues.md, release-plan.md and maintainer-acceptance.md.
