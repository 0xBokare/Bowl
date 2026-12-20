# Phase 20 · Internal alpha log

## 20A · Freeze and audit

Source at branching `4e8401c510ab5bc3c39f83074ded395a02362a39`. Default main `d3eb3e1f800af2bd4ff5fd19fbb6e911657cda9e` is an ancestor. Clean working tree. Scanned 615 tracked paths including package manifests, historical evidence and workflows. GitHub returned 24 open PRs and no open standalone issues. Feature freeze applies to both repos. Preserve version 0.0.1, MIT, approved artwork and experimental v1. No distribution approval.

The table is the pre-branch snapshot. Ancestor checks compare each PR head with the Phase 19.1 tip. No branch-protection assumption follows from an ancestry check.

| PR | State | Base | Head | Revision | Ancestor |
|---|---|---|---|---|---|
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

Before any rename inspect 86 tracked references with `git grep -IlE 'zero-brouser|0xOwl-SDK'`. Keep immutable evidence unchanged. Confirm links, package metadata, branch rules and external integrations manually.

Resume from the latest Phase 20 branch and check the two draft PR heads before any new edits. Record immutable revisions in the external run record after packaging. Do not rewrite historical reports.

## 20B · Navigation and restoration

Pins use validated indexes after private, crashed and non-root filtering. Ctrl+Shift+R uses the focused browser action gate with active-document checks. Fifteen browser, editing and alpha tests passed. One browser window remains intentional given global active tab, layout, trusted IPC sender and SDK ownership.

## 20C and 20K · Preferences and migration

Preserve pending homepage edits across unrelated setting changes. Report save errors. Limit typed categories to supported routes. Protect malformed, oversized, symlinked and incompatible preferences and library data on disk. Suppress new history while locked. Suppress automatic session consumption and saving when settings are unreadable. Drop stale asynchronous library responses and avoid requests for private and intermediate loading states. Typecheck and 35 focused tests passed including repeated reads, provider selection and interrupted writes. Restore backups before downgrading.

## 20D–K · Regression plan and recovery

Reused Phase 12 terminal host checks, desktop DOM and workflow probes, extension fixtures, passive diagnostics and the installed SDK driver. Stability adds real 1/5/10/20-tab snapshots with CPU, descriptor and process samples, 1,000 bounded cycles, 500 extra guest pairs and 1,500 confirmed tool switches. Preserve crash recovery, idle and cleanup assertions. Four isolated source-store migrations passed locally on d09bd70, 79a224b, 5a8c995 and 4e8401c with two upgrades per fixture and original-reader rollback on the backup. This covers settings, library and terminal font. Existing packaged tests cover earlier product names. Full hardware and independent audits remain open. Review the exact head's native, stability, SDK, terminal, accessibility and packaging artifacts before acceptance.

## 20L–O · Documentation and handoff

Updated release navigation and historical labels. Documentation validation passed on 237 Markdown files and 204 commands. Local merge-tree against origin/main matched the Phase 20 tree after the functional changes. Run the detached rehearsal on the submitted head, then check both PRs, the independent kit extraction and phase20-acceptance.md. The PR register is the mutable record for final revisions, CI results and retrieval digests. Physical, legal, accessibility, security and distribution decisions remain external.
