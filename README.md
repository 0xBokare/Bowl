<p align="center"><img src="docs/branding/approved-logo.svg" alt="Bowl, viewed from above" width="248"></p>

# Bowl

**Browse. Script. Automate. Investigate.**

Bowl puts a Chromium browser, a native terminal and a workflow editor in one Linux window. Browse normally with the tools hidden. Open a workspace to inspect a page, test a local script or turn a form interaction into a reviewed routine.

[![MIT license](https://img.shields.io/badge/license-MIT-394451)](LICENSE) [Checks](https://github.com/0xBokare/Bowl/actions) · [Handbook](docs/alpha/start.md) · [Bowl SDK](https://github.com/0xBokare/Bowl-SDK/tree/phase-21/public-alpha-sdk) · [Contribute](CONTRIBUTING.md)

![Bowl opening a new tab in dark mode, from the Phase 20 Linux build](docs/alpha/home.png)

**[Alpha 1 downloads](https://github.com/0xBokare/Bowl/releases/tag/v0.1.0-alpha.1)** · [SHA256SUMS](docs/alpha/SHA256SUMS) · [Build source](https://github.com/0xBokare/Bowl/tree/d0d9c3400708a10d7777e04d8eed2de428cff143). The published tag points to the earlier 0.0.1 source. The linked commit reproduces the source tree of local build `8a501fc791c02692ea83c34ff595caf083bd47b6` (tree `b83b486aab4504f69bddff91571e7907058047cf`). The Linux x64 artifacts are unsigned and experimental.

## Try the candidate

Use synthetic data and a disposable account. [Installation and removal](docs/alpha/install.md) · [Limitations and privacy](docs/alpha/privacy.md) · [Release notes draft](docs/alpha/notes.md)

With the reviewed candidate files in one directory, compare the checksum list with the separate reviewer record, then run as a regular desktop user.

```bash
sha256sum -c SHA256SUMS && chmod u+x Bowl-0.1.0-alpha.1-linux-x86_64.AppImage && ./Bowl-0.1.0-alpha.1-linux-x86_64.AppImage
```

Press **Ctrl+L** and enter a URL. Searches on new profiles use **Yandex**. Choose Google, Bing or DuckDuckGo in [Settings](docs/settings.md). Upgrades retain valid provider selections.

## From a page to a workflow

1. Press **Ctrl+Shift+E**. Open Elements → Explore and pick a control. Check its accessible name and preview the match.
2. Use **Add to Workflow** to open [Automation Studio](docs/alpha/tutorials.md). Validate before running and inspect the origin and actions before approving.
3. Open the terminal with **Ctrl+backtick**. Type `help` in [Bowl Console](docs/reference/terminal-commands.md). Choose [System Terminal](docs/alpha/tools.md) for real shell commands executed under your Linux account.

![A branching visual workflow in the Phase 20 Linux build](docs/alpha/studio.png)

[Build a declarative extension](docs/alpha/extensions.md) · [Inspect network activity](docs/network-inspector.md) · [Review security boundaries](SECURITY.md) · [Full documentation](docs/README.md) · [Roadmap](ROADMAP.md)

Maintained by [0xBokare](https://github.com/0xBokare) under the [MIT license](LICENSE).
