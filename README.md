<p align="center"><img src="docs/branding/approved-logo.svg" alt="Bowl, viewed from above" width="248"></p>

# Bowl

**[Start with Alpha 2](docs/alpha-2.md)** · Installation, the new Graphite interface, project files and CLI setup. The Alpha 1 downloads below are historical.

[Calculate grades from CSV and fill a reviewed form](examples/college/README.md)

[Mixed forms and reviewed record groups](docs/batch-processing.md#multiple-groups-and-mixed-controls) · [Line debugger](docs/script-runner.md#line-debugger) · [Run 100 reviewed records](docs/batch-processing.md) · [Edit scripts and use checkpoints](docs/script-runner.md#editing-and-checkpoints)

[Try Bowl on public sites](docs/authorized-testing.md) · [Run a field script](docs/field-scripts.md)

[Excel to website and website to Excel](docs/data-automation.md) · [Supported formats and data commands](docs/data-transformation.md)

On the development branch, [use multiple files and export filtered page data in Python or Node](examples/file-reports/README.md), or [run a saved script or prepare a spreadsheet in Studio](docs/script-runner.md). The guide covers reviewed batches, named profiles and recovery after an interruption.

**Alpha 2 candidate · 0.1.0-alpha.2** (unpublished). The Linux build is `Bowl-0.1.0-alpha.2-linux-x86_64.AppImage`. It includes the field script editor, dropdown checks before editing, better session restoration and a resizable Output panel. Review extensions again before enabling them. Alpha 1 extension manifests need an exact version update. Verify candidate files with the SHA256SUMS provided alongside them. The published Alpha 1 checksums apply only to Alpha 1 downloads.

**Browse. Script. Automate. Investigate.**

Bowl puts a Chromium browser, a local script editor and a workflow editor in one Linux window. Browse normally with the tools hidden. Open a workspace to inspect a page, test a local script or turn a form interaction into a reviewed routine.

[![MIT license](https://img.shields.io/badge/license-MIT-394451)](LICENSE) [Checks](https://github.com/0xBokare/Bowl/actions) · [Handbook](docs/alpha/start.md) · [Bowl SDK](https://github.com/0xBokare/Bowl-SDK/tree/phase-17/automation-sdk) · [Contribute](CONTRIBUTING.md)

![Bowl opening a new tab in dark mode, from the Phase 20 Linux build](docs/alpha/home.png)

**[Alpha 1 downloads](https://github.com/0xBokare/Bowl/releases/tag/v0.1.0-alpha.1)** · [SHA256SUMS](docs/alpha/SHA256SUMS) · [Release notes and matching source](docs/alpha/notes.md)

The public Alpha 1 tag points to older source. Use the build link in the release notes for reproduction.

## Try Alpha 1

Use synthetic data and a disposable account. [Installation and removal](docs/alpha/install.md) · [Limitations and privacy](docs/alpha/privacy.md) · [Release notes draft](docs/alpha/notes.md)

Download the AppImage and save the raw browser checksum file above as `SHA256SUMS` in the same directory. Run as a regular desktop user.

```bash
sha256sum -c SHA256SUMS && chmod u+x Bowl-0.1.0-alpha.1-linux-x86_64.AppImage && ./Bowl-0.1.0-alpha.1-linux-x86_64.AppImage
```

Press **Ctrl+L** and enter a URL. This development branch defaults to **Yandex**. The released Alpha 1 defaults to Yandex. [Settings](docs/settings.md) preserves valid choices on upgrade.

On this branch, Ctrl+J opens a searchable Downloads tab. Use the toolbar buttons for recent transfers and reviewed extension actions. See [browser changes and the Kali checklist](docs/post-alpha-experience.md).

## Run a local program

On this development branch, open a trusted Project and choose **Run on active tab** or use `bowl -a -s registration.py` in Linux. [Register synthetic students](docs/script-runner.md) with Python, JavaScript or a reviewed Studio workflow. The embedded shell and command console have been removed. Local code runs with your account privileges.

## Run a field script on the development build

Open a normal form page, toggle the workspace and choose **Scripts → Field script → Find fields**. Insert the named controls, check the values and press **Run**. The five supported calls run without per-action popups on that document. [Try the Selenium example](docs/field-scripts.md) or check [how external SDK approvals differ](docs/sdk-field-sessions.md). The published Alpha 1 build predates this editor.

## From a page to a workflow

1. Press **Ctrl+Shift+E**. Open Elements → Explore and pick a control. Check its accessible name and preview the match.
2. Use **Add to Workflow** to open [Automation Studio](docs/alpha/tutorials.md). Validate before running and inspect the origin and actions before approving.
3. Open **Project** to run a saved file. **Ctrl+backtick** toggles read-only Output. See [the development branch guide](docs/script-runner.md) for Linux commands and SDK setup.

![A branching visual workflow in the Phase 20 Linux build](docs/alpha/studio.png)

[Build a declarative extension](docs/alpha/extensions.md) · [Inspect network activity](docs/network-inspector.md) · [Review security boundaries](SECURITY.md) · [Full documentation](docs/README.md) · [Roadmap](ROADMAP.md)

Maintained by [0xBokare](https://github.com/0xBokare) under the [MIT license](LICENSE).

### Two-way data automation

See the [product requirements](docs/core-product-requirements.md), [Excel and website walkthroughs](docs/data-automation.md), [file formats and calculations](docs/data-transformation.md) and [Toolbox](docs/toolbox.md). Browser Settings opens in its own tab. For pairing, use Toolbox preferences on a visible site. Internal builds use synthetic examples. Trusted local scripts run with your OS account permissions.

### Reusable automation projects

[Pick individual fields, edit helpers and process files](examples/project/README.md) in the docked Project editor. Try the two-record Python pet form or preview a folder of Markdown articles with Node. Both examples start without submitting anything.

[Project evidence and extended runs](examples/project/README.md#optional-verification-files) cover reviewed viewport, simplified HTML and network status exports with the matching development SDK.

[Reviewed batches](docs/batch-processing.md) support up to 100 rows with distinct website receipts, live counts and masked outcome reports. Project includes Save all and a full-path open-file switcher.
