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

The command dispatches to an existing instance. Its exit code does not report script success. Check Output for the process result. One process can run at a time. Output retains the last 65,536 characters. Interactive stdin, shell scripts and private tabs are unavailable. Use .mjs for ES modules. In CommonJS use dynamic import to load the SDK, as shown in [automation.js](../examples/classroom/automation.js). Run it with `bowl -a -s automation.js`.

Use Browser.current() once per active-tab launch. It requests metadata by default. Additional capabilities still need authorization. Navigation or revocation can invalidate access. Check the last confirmed record before retrying any submission.

## Classroom exercise

Copy the contents of `examples/classroom` into the practice project. In that folder run the following in a separate Linux terminal.

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory site
```

Only the fixture page is served. Open http://127.0.0.1:8765/ in Bowl. In the first terminal, run `bowl -a -s register.py`. Approve the requested operations in Bowl. The example validates both synthetic rows before any edits, calculates the percentage with a sample 40% pass threshold, and checks the complete receipt before waiting ten seconds for the next student. The page keeps receipts in memory. If interrupted, inspect the page before doing anything else. Refresh to reset this demonstration only.

The existing five-minute session and twelve-mutation limit allow two records with five fields and one submit each. This is a practice form. Do not put real student information in this sample.
