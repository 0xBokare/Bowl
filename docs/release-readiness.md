# Internal alpha release readiness — evidence under review

Application 0.0.1; proposed 0.1.0-alpha.1. Draft PR #7, no merge/tag/publication approval. The baseline application at 3c3561c passed push 49721909836 / PR 49721916354 (121/121). This report is not a public release approval.

| Gate | Status | Evidence and remaining limitation | Maintainer approval |
|---|---|---|---|
| Existing Phase 7 behavior | Passed | 3c3561c paired CI; all baseline native tests | Integration |
| Export/migration hardening | Passed | 81322bf paired 49724083361 / 49724092780 | Integration |
| Supply-chain remediation | Pending | Actual baseline 10 moderate; 49724546601 generated zero-advisory Packager candidate, full migration qualification required | Release |
| Alpha compatibility | Passed (simulation) | 81322bf all six bundles, quarantine and downgrade; actual version not changed | Version bump |
| Native layout / About | Pending | 132 unit tests and push 49724547690 native layout observations; PR native dialog timing failure; fresh pair required | Acceptance |
| Expired certificates / stability | Pending | New bounded fixtures; actual logs required | Acceptance |
| Artifact checksums/SPDX | Blocked | 4f82436 build and package passed but npm SBOM rejected incompatible legacy minimatch requirements; alternative packaging qualification pending | Release |
| Native FUSE / Debian / Kali | Pending | Only extracted Ubuntu CI verified, actual platform acceptance required | Acceptance |
| Windows/macOS | Not applicable | Unverified future platforms; excluded from Linux candidate | Future |
| Physical 2-core / 8 GB and soak | Pending | Procedure documented, no physical hardware result | Acceptance |
| Comprehensive accessibility | Pending | Automated/native observations not comprehensive assistive-technology audit | Acceptance |
| Independent security review | Blocked | Internal engineering review only | Release |
| Signing/provenance | Blocked | Unsigned candidate; no authorized signing keys or attestation | Release |
| Complete native-component SBOM | Pending | npm graph and renderer modules not exhaustive Chromium inventory | Release |
| Integration/publication | Blocked | Stacked drafts; maintainer decision required, no publish job | Explicit |

See [acceptance](maintainer-acceptance.md), [dependency remediation](dependency-remediation.md), [artifact verification](artifact-verification.md), [stability](stability-qualification.md), [upgrade/downgrade](upgrade-downgrade.md). This report must be updated from actual latest paired logs before any closure.
