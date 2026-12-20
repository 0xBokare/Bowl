# Phase 18 progress

## 18A · 20 December 2026

Clean branches from browser 79a224b and SDK e3ebe38. Both drafts remain open. All ten browser and eight SDK base runs succeeded. Phase 17 measured idle shell RSS of 272.11 MiB versus 252.32 before Studio. Post-collection it was 183.42 versus 174.95 MiB. Listener counts stabilized at 281. Compare both natural idle and retained heap after the new workload. Physical acceptance remains open.

The browser already validates strict v1 and v2 JSON, maps operations to registered commands, protects the six bundled identities, migrates the atomic registry and quarantines stale approvals. Manager review, one-use execution, document checks and dataset ownership stay authoritative. Keep Extension Studio inside Extensions. Authoring generates data offline using a browser-generated schema. Leave automation protocol v1 independent. Permit workflow composition only for explicitly pinned, read-only operations with an additional review inside the existing lock. The Inspector continues to issue document-bound handles only.

Resume on phase-18/extension-ecosystem and phase-18/extension-toolkit. Inspect the latest draft checks and pin before relying on any candidate. Remaining work at audit includes authoring, integration, qualification, documentation and packaging.

## 18B · Registry

Local updates retain one integrity-checked earlier definition inside the atomic registry. Explicit rollback requires another review and installs disabled. User presentation preferences have a fixed shape. Each document keeps at most 50 redacted extension events in memory. The original 23 extension tests passed locally. Add rollback and interruption fixtures before acceptance.

## 18C–E · Authoring

Added local source and state filters, sort, review details, diagnostics, favorites, settings and opt-in visual operation picker with manifest text. Open and Save require native file dialogs, bounded input and trusted renderer context. The v2 extension schema adds sample, roleCount and optional license. PASS for typecheck and documentation command validation (177 commands). Browser checks remain authoritative. Continue with CLI parity, workflow integration and native evidence.

## 18F–G · Contract and catalog

SDK authoring consumes the emitted Draft 7 document with operation metadata. Added Page Information, Control Explorer and Table Cleaner. All nine pass the historical v1 digest comparison where applicable. Local 23 extension tests passed after catalog changes. Run native installation and installed client examples in CI.

## 18H–J · Integration

PASS for 46 focused tests and TypeScript. Select an enabled one-operation page reader in Studio. Each top-level extension node consumes one command in the existing lock. The gateway checks its exact definition and shows a native confirmation. External automation rejects these plans. Persist favorites and explicitly saved public labels on supported trusted origins. Save before moving to a different renderer. Next run security, lifecycle and installed-package checks.

## 18K · Qualification harness

Five additional test cases exercise 100 lifecycle and rollback cycles, 500 validations and interpreter executions, 100 aborts and 100 pinned integrations using controlled handlers. PASS locally, alongside renderer build and typecheck. The 10, 50 and 100 entry tests are models. The registry still accepts 30 installations. Added native desktop captures, UI validation and rollback. Transfer draft stages one unsaved workflow copy for another workspace on the same document for up to 60 seconds. It excludes runtime parameters. Final hosted results belong to the draft PRs.

## 18L–M · Candidate

See phase18-acceptance.md and the draft PR for exact run results, outstanding limitations and package checksums. Rebuild the SDK against the exact browser head. Do not reuse earlier evidence after an edit.

Hosted CI on 7bc26d7 caught a six-package migration expectation. Expanded migration coverage to all nine definitions, reran the three migration tests locally (PASS) and added native invalid-draft and result captures. Requalify the resulting revision.

## 18E, 18J and 18M follow-up

Added synchronized properties, role and sample controls, same-renderer recovery and native redacted event export. Added regression coverage for real packaged lifecycle via Linux accessibility, light theme, invalid drafts, console, update preview, history export and workflow insertion. Type checking passed locally. Requalify both draft heads with the new browser pin. Earlier timed evidence is historical only.

On face41a the unpacked extension test passed, then left the workspace maximized. This hid the target for the subsequent protocol client. Use the direct Open extensions button and retain interactive page visibility throughout. Keep all four native reviews required.
The same push saw BUSY after Stop watch. Wait for the job to drain before the existing healthy-target assertion. Never retry tab recovery.
