# Phase 21 · Internal alpha log

## 21A · Freeze and audit

Source at branching `e6385e74e61759836f00cf30532e6a0e09e864ac`. Default main `d3eb3e1f800af2bd4ff5fd19fbb6e911657cda9e` is an ancestor. Clean working tree. Scanned 624 tracked paths including package manifests, historical evidence and workflows. GitHub returned 25 open PRs. Feature freeze applies to both repos. Preserve version 0.0.1, MIT, approved artwork and experimental v1. No distribution approval.

The table is the pre-branch snapshot. Ancestor checks compare each PR head with the Phase 20 tip. No branch-protection assumption follows from an ancestry check.

| PR | State | Base | Head | Revision | Ancestor |
|---|---|---|---|---|---|
| 28 | open draft | phase-19.1/browser-ui-redesign | phase-20/alpha-release-hardening | e6385e74e6 | yes |
| 27 | open draft | phase-19/developer-security-workspace | phase-19.1/browser-ui-redesign | 4e8401c510 | yes |
| 26 | open draft | phase-18/extension-ecosystem | phase-19/developer-security-workspace | 5a8c995f81 | yes |
| 25 | open draft | phase-17/visual-automation-studio | phase-18/extension-ecosystem | afc18f2095 | yes |
| 24 | open draft | phase-16/advanced-dom-inspection | phase-17/visual-automation-studio | 79a224bd82 | yes |
| 23 | open draft | phase-15/programmable-automation | phase-16/advanced-dom-inspection | b8ad544f62 | yes |
| 22 | open draft | phase-14.4/memory-stability | phase-15/programmable-automation | 8c8f0988d3 | yes |
| 21 | open draft | phase-14.3/automation-qualification | phase-14.4/memory-stability | d09bd705c0 | yes |
| 20 | open draft | phase-14.1/bowl-rebranding | phase-14.3/automation-qualification | 068e4d58b1 | yes |
| 19 | open draft | phase-13/browser-automation-protocol | phase-14.1/bowl-rebranding | 211cbbcbc5 | yes |
| 18 | open draft | phase-12/native-terminal-project-workspace | phase-13/browser-automation-protocol | dd4a8a1c43 | yes |
| 17 | open draft | phase-11/professional-ui-workspace | phase-12/native-terminal-project-workspace | 12175a6a1a | yes |
| 16 | open draft | phase-10.5/final-closure | phase-11/professional-ui-workspace | 990e7383cc | yes |
| 15 | open draft | phase-10.4/professional-documentation | phase-10.5/final-closure | 214981e375 | yes |
| 14 | open draft | phase-10.3/release-freeze-integration | phase-10.4/professional-documentation | 34a0ce7a41 | yes |
| 13 | open draft | phase-10.2/final-acceptance-integration | phase-10.3/release-freeze-integration | f68ac8bc91 | yes |
| 12 | open draft | phase-10.1/essential-browser-features | phase-10.2/final-acceptance-integration | f7479c4156 | yes |
| 11 | open draft | phase-10/stabilization-integration | phase-10.1/essential-browser-features | de290296ee | yes |
| 10 | open draft | phase-9/0xbrowser-rebranding | phase-10/stabilization-integration | 7cbbf06c6b | yes |
| 9 | open draft | phase-8/native-browser-experience | phase-9/0xbrowser-rebranding | 0424c6e199 | yes |
| 8 | open draft | phase-7/alpha-release-hardening | phase-8/native-browser-experience | fa3a8c674c | yes |
| 7 | open draft | phase-6/extension-sdk | phase-7/alpha-release-hardening | cbd08edc47 | yes |
| 6 | open draft | phase-5/network-security-workspace | phase-6/extension-sdk | 67fd0703b1 | yes |
| 5 | open draft | phase-4/script-engine-workflows | phase-5/network-security-workspace | 250e620123 | yes |
| 4 | open draft | main | phase-4/script-engine-workflows | 03759a409a | yes |
| 3 | closed  | main | phase-3/advanced-element-engine | d60bf2ccef | yes |
| 2 | closed  | main | phase-2.2/modern-ui-architecture | a048f52f29 | yes |
| 1 | closed  | main | phase-2/automation-foundation | c369bf87c1 | yes |

Before any rename inspect 88 tracked references with `git grep -IlE 'zero-brouser|0xOwl-SDK'`. Keep immutable evidence unchanged. Confirm links, package metadata, branch rules and external integrations manually.

Resume from the latest Phase 21 branch and check the two draft PR heads before any new edits. Record immutable revisions in the external run record after packaging. Do not rewrite historical reports.

## 21A–B · Evidence

The maintainer confirms physical Kali Linux x64 testing on an i3-4130 with 8 GB of RAM and a 256 GB SSD. No individual acceptance report, revision or digest supplied by the tester was available for comparison. The archived internal Phase 20 image had SHA-256 fa86448d50f4815aa6e8cc35cc1c576ab68746f4c3e47aa500a9a8a100e5b3f1. No claim is made for a rebuilt binary. The previous ten browser and eight SDK workflow results are historical only.

The previous tips remain the bases. Audit the default branch again before integration. The new draft PR records exact source IDs, merge-tree rehearsal results, checks and artifacts after build. No integration or distribution decision is implied.

## 21C–O · Preparation

The isolated preview-alpha script prints a metadata patch. git apply --check passed without applying it. Rebuild and requalify only after version approval. Added the handbook, local tutorials, issue forms, release plan and preview notes. Existing Phase 20 native images in README are labeled. Search and highlighting build offline with Pandoc. Browser-only build created 13 pages. The 204 registered commands and 15 diagrams remain under validation. Heading extraction is available as an Inspector read only. No new extension operation was introduced.

## 21P–R · Checkpoint

Retrieve the exact push archives after CI and compare the SDK pin, schema and hashes. Record the final runs and actual image provenance on the matching draft. External gates include a verified private security channel, independent reviews, final versions, integration, registration and publication decisions. Follow [the runbook](alpha/release.md) and stop before publication. Resume by checking both draft heads against the latest digest record.
