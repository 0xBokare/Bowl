# Internal candidate register

[Phase 21 browser PR](https://github.com/0xBokare/zero-brouser/pull/29) and [SDK PR](https://github.com/0xBokare/0xOwl-SDK/pull/12) track new qualification. See [progress](../phase21-progress.md). Earlier digests below are historical.


For Phase 20 use [browser PR 28](https://github.com/0xBokare/zero-brouser/pull/28) and [SDK PR 11](https://github.com/0xBokare/0xOwl-SDK/pull/11) as the mutable retrieval register. Accept only a record containing the verified package hashes and matching push revisions. Do not infer package availability from a source commit. No public release is authorized.

The last retrieved checkpoint at branch creation was [4e8401c](https://github.com/0xBokare/zero-brouser/actions/runs/50638347690) with SDK c4df9b3. The Phase 19.1 AppImage digest was `950833c961ad6a3515a41ffbeb2ef4d67c77d36723d898085f4d3f3124511367`. It is historical evidence only.

## Historical 0xOwl checkpoint


Newest fully retrieved push candidate at this checkpoint, exact source `ec11e0032200b9feca6293342a60f2b48f4881ff`, version 0.0.1. Full native/package CI [49974708861](https://github.com/0xBokare/zero-brouser/actions/runs/49974708861) and independent retrieval passed, extended native scope [49974708860](https://github.com/0xBokare/zero-brouser/actions/runs/49974708860) passed ten permission contexts and 20 real examples. Documentation [49974708906](https://github.com/0xBokare/zero-brouser/actions/runs/49974708906) passed. Later branch edits do not inherit these results. PR verification on this exact source was still running at the checkpoint; latest completed successful Phase 10.5 PR [49974604639](https://github.com/0xBokare/zero-brouser/actions/runs/49974604639) was at 42d090cf7463b6f78c606ddd7f04fd53767238b6.

[Complete candidate ZIP](https://github.com/0xBokare/zero-brouser/actions/runs/49974708861/artifacts/17079813193) · [AppImage](https://github.com/0xBokare/zero-brouser/actions/runs/49974708861/artifacts/17080059359) · [Native diagnostics](https://github.com/0xBokare/zero-brouser/actions/runs/49974708861/artifacts/17080521238) · [Packaging diagnostics](https://github.com/0xBokare/zero-brouser/actions/runs/49974708861/artifacts/17080002705).

AppImage `0xOwl-0.0.1-linux-x64.AppImage`, 127896056 bytes; SHA-256:

```text
1438a6fdaa38ce025db2c6e2194d9abd6985abb49a328be166bedc03da2a7e2a
```

Electron 45.8.0 / Chromium 156.0.8078.149 / embedded Node 24.24.0. 179/179 unit tests, historical 12/12 and essential 20/20 native stages, zero npm audit findings, 90 regular files, six ELF, nine top-level notices and 914 ASAR members. SPDX and retrieved artifact verification passed. Unsigned, unattested, internal; retention/sign-in applies.

## Earlier same-source stability and targeted evidence

Source `0b4d804a70a60d4bd74d35e815c7bb9a1c2e3d8a`: full push [49973124403](https://github.com/0xBokare/zero-brouser/actions/runs/49973124403), targeted [49973124543](https://github.com/0xBokare/zero-brouser/actions/runs/49973124543) and stability [49973124485](https://github.com/0xBokare/zero-brouser/actions/runs/49973124485) passed. 300/300 cycles; actual virtual CUPS raster and direct PDF comparison. [Earlier candidate](https://github.com/0xBokare/zero-brouser/actions/runs/49973124403/artifacts/17079523573), SHA-256 f15c8ef4a9b47dc39ac3b180690be0ba0aa9589cfc3dc75fbafea15103b7cb45. Later source edits are tests/docs, not evidence of a new same-revision soak; re-run on final integration commit. Prior Phase 10.4 source 34a0ce7a412627636247609b6572f607ec556a9d push [49970251698](https://github.com/0xBokare/zero-brouser/actions/runs/49970251698), PR [49970259159](https://github.com/0xBokare/zero-brouser/actions/runs/49970259159).

See [final acceptance](final-acceptance.md). No public release, merge, rename, signing, attestation, tag or version bump authorized.
