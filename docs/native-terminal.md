# Native system terminal

0xOwl has two distinct terminal modes. The 0xOwl Console retains the `0xO >` prompt and reviewed browser commands. System Terminal is a real Linux controlling PTY, owned by the main process and driven by an xterm.js view. It is not a browser automation interface.

## Requirements and first use

Linux x64, non-root desktop session, system `/usr/bin/python3` (CPython 3 with Unix PTY support), /proc mounted, an installed shell and ordinary OS permissions. Node.js and additional shells are optional, separately installed by the user. Open the terminal with the existing browser control or Ctrl+backtick, choose System Terminal, choose a detected shell/interpreter, then New session. With no project, initial execution asks for native consent. With a project open, trust is required before creation. No package or interpreter installs itself.

The shell prompt, startup files, pipes, redirection, job control, variables and command syntax are the actual host shell. For example, type `pwd`, `ls -la`, `git status`, `python3 main.py` or `node main.mjs` in a Bash session, if the respective tools are installed. Native Ctrl+C interrupts the foreground process; Ctrl+Shift+C/V explicitly copy/paste; Ctrl+Shift+F opens output search. Terminal responses are not browser commands.

## Sessions and placement

Up to six simultaneous sessions, stable UUIDs, named selection, rename, exit status, explicit restart, close and interrupt. Main-process ownership survives hiding, four-edge docking, overlay and detached-window transitions without restarting processes. Closing the visual terminal hides its view; Close session terminates that session. Project close/switch/revocation and app shutdown close application-owned sessions. A deliberately detached process, daemon or separate OS session can outlive its parent; no containment claim.

Output retention is memory-only, bounded to 262,144 UTF-16 code units per session and 2,000 xterm scrollback lines; old output may be discarded. Output notifications are coalesced. Restore replays bounded ANSI output, not a byte-perfect terminal emulator snapshot or alternate-screen state. No commands/sessions are automatically restored after app restart. Concurrent native terminal splits and center placement of the primary terminal are not implemented; existing primary four edges and maximize are retained.

The Linux PTY helper uses CPython forkpty and TIOCSWINSZ rather than a node-pty addon. The helper is unpacked from ASAR and must be installed intact. OSC and DCS/APC/PM/SOS control strings are filtered; hyperlink/clipboard control sequences do not execute application actions. User copy/paste remains explicitly focused. Local processes are not OS-sandboxed. See [trust](workspace-trust.md), [architecture decision](adr-0002-native-terminal-trust-boundary.md), and [profiles](terminal-profiles.md).
