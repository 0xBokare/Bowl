# Bowl Alpha 2 for Linux x86_64

This is an unsigned prerelease candidate. Use a separate test profile, synthetic records and sites you are authorized to automate. The [Alpha 1 handbook](alpha/start.md) documents the earlier public release. Its checksums and terminal instructions do not apply here.

## Install and verify

Download the five matching assets and SHA256SUMS together, or extract the complete bundle into a fresh directory. Check the checksum list against the release information from the maintainer. Run these commands there as a regular desktop user.

```bash
sha256sum -c SHA256SUMS &&
chmod u+x Bowl-0.1.0-alpha.2-linux-x86_64.AppImage &&
./Bowl-0.1.0-alpha.2-linux-x86_64.AppImage
```

Stop on any mismatch. Keep Chromium sandboxing enabled. If mounting fails, check AppImage support on your distribution. For an isolated named profile, use the launcher below instead of opening the AppImage directly.

## Browse and work

Press Ctrl+L to search or open a URL. Fresh profiles use Yandex. Choose **Customize Bowl** for Graphite Dark, Light or System. Use the browser menu for [Settings](settings.md). In narrow Settings tabs the category list becomes a selector.

On a regular New Tab choose **Project**, **Workflows** or **Datasets**. Private tabs omit these shortcuts. Use the workspace icon beside the address bar to return to the active tool. On narrow docks use the placement selector for left, right, top or bottom. Project stays in the main window. The Output panel shows script results. Use your operating system terminal for commands.

1. Choose **Project → Open folder**. Inspect the code and dependencies before trusting the folder. Trusted scripts run with your Linux account's file and network permissions.
2. Open a saved Python or JavaScript file. Use **Choose data** for up to 100 project files. Your script supplies the file readers, calculations and output format.
3. Try the [college CSV preview](../examples/college/README.md) with **Run File** under **Run options**. Verify grades.csv before considering any website interaction.
4. On an authorized web page, expand **Insert page fields** to insert a chosen control into your code. Check the locator, save, then use **Run on active tab**. Review the target and requested access. Stop and check the site's receipt before repeating any uncertain submission.
5. For reusable steps use [Workflows](batch-processing.md). For offline transformations see [data preparation](data-transformation.md).

## External terminal

Install Node.js 22 or newer. Run from the verified assets directory. The launcher is in the examples ZIP. The SDK's separate bowl-session utility manages sessions.

```bash
unzip Bowl-SDK-examples.zip
export BOWL_APPIMAGE="$PWD/Bowl-0.1.0-alpha.2-linux-x86_64.AppImage"
chmod u+x "$BOWL_APPIMAGE" Bowl-SDK-examples/bin/bowl
export PATH="$PWD/Bowl-SDK-examples/bin:$PATH"
bowl --profile alpha2 open
```

Use the same profile for subsequent commands, for example `bowl --profile alpha2 tabs list --all`. Paired commands such as `bowl inspect fields` use the SDK socket and instance instead. Omit `--profile` for those commands. Review any prompts in the browser. See [script setup and debugging](script-runner.md) and [recovery](submission-recovery.md). Alpha 2 uses Python 0.1.0a2 and @bowl/sdk 0.1.0-alpha.2 with experimental protocol v1. Recheck extension manifests and permissions before enabling them.
