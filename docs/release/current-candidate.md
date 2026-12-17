# Current verified internal candidate

Latest fully retrieved candidate observed at the closure checkpoint, source `0b4d804a70a60d4bd74d35e815c7bb9a1c2e3d8a`, version 0.0.1. This is not evidence for a later branch head.

| Gate | Exact evidence |
|---|---|
| Full push and retrieval | [49973124403](https://github.com/0xBokare/zero-brouser/actions/runs/49973124403), passed |
| Unit tests | 179/179, full and production npm audits zero |
| Native | 12 historical and 20 essential stages, sandboxed package, migration/rollback, SPDX and independent retrieval |
| Targeted | [49973124543](https://github.com/0xBokare/zero-brouser/actions/runs/49973124543), all three jobs passed on same source |
| Stability | [49973124485](https://github.com/0xBokare/zero-brouser/actions/runs/49973124485), 300/300 cycles on same source |
| PR/extended | Later closure revisions require their own passing evidence; see [final acceptance](final-acceptance.md) |

[Complete candidate ZIP](https://github.com/0xBokare/zero-brouser/actions/runs/49973124403/artifacts/17079523573) · [AppImage artifact](https://github.com/0xBokare/zero-brouser/actions/runs/49973124403/artifacts/17079782749) · [Native diagnostics](https://github.com/0xBokare/zero-brouser/actions/runs/49973124403/artifacts/17079896082) · [Packaging diagnostics](https://github.com/0xBokare/zero-brouser/actions/runs/49973124403/artifacts/17079762826).

AppImage: `0xOwl-0.0.1-linux-x64.AppImage`, **127896056 bytes**. SHA-256:

```text
f15c8ef4a9b47dc39ac3b180690be0ba0aa9589cfc3dc75fbafea15103b7cb45
```

Electron 45.8.0 / Chromium 156.0.8078.149 / embedded Node 24.24.0. Independent retrieval checked 90 regular files, six ELF, nine top-level notices, 914 ASAR members, SPDX, byte identity. AppImage unsigned and not attested. Artifact retention/sign-in applies. Not a public release.

Prior fully verified Phase 10.4 source 34a0ce7a412627636247609b6572f607ec556a9d: push [49970251698](https://github.com/0xBokare/zero-brouser/actions/runs/49970251698), PR [49970259159](https://github.com/0xBokare/zero-brouser/actions/runs/49970259159), SHA-256 5a6f79010fd5331b847a6b04ddae2b976aea9707ad89a1c2e302710cde0c852b. Historical Phase 10.3 evidence retained in its phase record. No merge, rename, signing, attestation, tag, version bump or publication authorized.
