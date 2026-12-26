# Build Your First Bowl Extension

A Bowl extension describes a bounded sequence reviewed by the browser. It cannot run a Chromium extension, npm module or arbitrary script. Use the SDK examples directory with the Python wheel installed in .venv.

## Create a reader

```bash
.venv/bin/bowl-ext init counter.json
.venv/bin/bowl-ext validate counter.json
.venv/bin/bowl-ext permissions counter.json
```

Open the JSON. Inspect its local dotted ID, name, description, author, category, package version, target application, permissions and entry steps. The author string is self-declared. Reserve zero.* for bundled definitions. For Alpha 1, use manifestVersion 2 and appVersion `0.1.0-alpha.1`. Legacy manifest v1 targets 0.0.1. V2 accepts an exact target or a constrained stable interval. Prereleases require an exact target. The maximum size is 64 KiB and the maximum sequence is 12 operations with a 30-second deadline.

## Install and test

Open a local test page you control. In Extensions enable Developer mode, choose New project and inspect the manifest or edit operation properties. Validate and save. Select Install local JSON and review the requested access. Enable separately. Review installed test requires a matching enabled definition. Inspect Result preview. Stop extension to cancel pending work.

## Try the supplied readers

Use the examples archive's extensions directory. Validate each file with the CLI before installing. Choose a fresh local page with the relevant content.

| File | Expected result |
| --- | --- |
| page-information.json | Page title and redacted location |
| link-collector.json | Link data from the current page |
| table-exporter.json | Table preview eligible for a separate confirmed export |
| table-cleaner.json | Duplicate rows removed from the newly extracted table |

There is no heading extraction action in the manifest. In Bowl Console use `dom find h1` followed by `dom text NODE` with a returned ID. This is a separate Inspector read. Do not add invented actions to a manifest.

## Manage changes

Review added permissions before installing a higher version. Verify the new definition and enable it again. If necessary use the available rollback entry and recheck its permissions. Inspect quarantine reasons before replacing an invalid package. Disable and remove unused entries. A configuration change never authorizes arbitrary file access.

Automation Studio supports eligible single top-level readers with additional review. Reinsert a changed dependency. External invocations, nested extension loops and workflow exports through this path are restricted.

[Manifest rules](../extension-manifest.md) · [Browser schema](../../protocol/extension-schema.json) · [Manager](../extension-manager.md) · [Workflow restrictions](../extension-workflow-integration.md)
