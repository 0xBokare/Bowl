# Run a saved script in Bowl

Development branch only. Install both repositories from `feature/script-runner`. Released binaries and SDKs do not provide this interface. Older screenshots and terminal walkthroughs describe earlier builds.

## Linux source setup

Use Node 22, npm, Python 3 with venv support and the normal Linux desktop sandbox. Start from the browser checkout with Bowl-SDK beside it. Use the same Linux account and profile for both launches.

```sh
npm ci
node node_modules/electron/install.js
npm run renderer:build
export PATH="$PWD/bin:$PATH"
sdk="$(realpath ../Bowl-SDK)"
npm ci --prefix "$sdk/packages/javascript"
npm run build --prefix "$sdk/packages/javascript"
mkdir -p "$HOME/bowl-practice"
cd "$HOME/bowl-practice"
python3 -m venv .venv
.venv/bin/python -m pip install "$sdk/packages/python"
npm pack "$sdk/packages/javascript"
npm install --ignore-scripts ./bowl-sdk-*.tgz
cp "$sdk/examples/python/active.py" automation.py
cp "$sdk/examples/javascript/active.mjs" automation.mjs
bowl &
```

1. Open a regular web page you control. In **Project**, open and trust only your practice directory. Review every file and dependency. Local programs have your Linux account's access. Keep confidential data out of stdout and stderr.
2. Enable **Automation Server** in Settings. Keep the intended page active. Save any edits before launching.
3. In Project, open a file and choose **Run on active tab**. For Python select the project interpreter at `.venv/bin/python` using its absolute path. **Run File** runs ordinary calculations without providing a browser connection.
4. Alternatively, run one command below in the same Linux terminal. The CLI chooses the project virtual environment for Python if present. The working directory inside the program defaults to the project root.

```sh
bowl -a -s automation.py
bowl -a -s automation.mjs
```

5. Confirm the script and target in Bowl. Review the SDK request in Automation Server before the pairing code expires. The examples print the page title. Use **Ctrl+backtick** to view Output, stop the process or clear its text.

The command dispatches to an existing instance. Its exit code does not report script success. Check Output for the process result. One process can run at a time. Output retains the last 65,536 characters. Interactive stdin, shell scripts and private tabs are unavailable. Use .js for CommonJS or a project configured for modules, .mjs for ES modules and .cjs for explicit CommonJS.

Use Browser.current() once per active-tab launch. It requests metadata by default. Additional capabilities still need authorization. Navigation or revocation can invalidate access. Check the last confirmed record before retrying any submission.
