# Permissions

The [field script editor](field-scripts.md) uses the visible Run button to authorize one bounded run. That authorization never transfers to a console command, saved workflow or SDK client.

## Local programs

A trusted project permits you to request a launch. Check the file, interpreter, target and arguments each time. Run File and Studio data processing receive no SDK ticket. Run on active tab sends a one-use ticket over a separate file descriptor. Approve only the intended client on that document. Switching tabs, closing a page or revoking access can interrupt the run. Local processes have host privileges even if pairing fails.

## External clients

Grant the requested set or deny. Metadata is the default reference-client capability. Discovery, extraction, interaction, navigation and events are separate opt-ins. Pairing alone cannot approve a write. A native review identifies the client, origin, operation, element and value where applicable. Development builds offer [Allow field (60s)](sdk-field-sessions.md) for eligible controls. Other interactions and navigation retain one-use review. Revalidate scope before/after review and before native dispatch. Existing executor locks and restrictions remain in force; external clients cannot use pre-approved console sessions to bypass action review. One selected normal tab, one document, one origin, main frame only. Tab switch, new document, origin change, private tab, recovery, close or unsafe visibility prevents continued access. Same-origin navigation and reload end authorization; no inherited grant. No generic coordinates, arbitrary evaluation or hidden sensitive inputs. Visible content may itself contain confidential information; approve extraction only on an appropriate page.

## Phase 13.1 semantics

Each issued reference is validated against the live node and semantic identity before action review and again after approval before scrolling/dispatch. Hidden referenced accessible labels and sensitive fields are not issued. Cached find/list can be stale; empty results are not proof of absence. A detached reference errors; exists does not return false. No automatic reference replacement. See [method matrix](../protocol/method-matrix.md).

## Optional local batch review

Individual action review remains the default. A checkpointed local loop with reviewBatch enabled can request one review for up to 12 ordered writes to named top-level fields and ordinary buttons. The dialog displays the actual values. Use public synthetic records. Changed targets, expiry, cancellation, navigation or revocation end the grant. A confirmation already visible before clicking stops the batch. A fresh message is still only a page signal. Reconcile receipts before continuing.

The grant lasts at most 60 seconds. Private tabs and SDK callers cannot use it. Local project processors need separate approval for each invocation. They run as your OS user. Neither imported workflows nor data files confer permission to run them.
