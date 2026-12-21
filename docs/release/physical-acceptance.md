# Physical Kali acceptance

Use a normal graphical Linux x64 account and disposable fixtures. Compare the independent digest of Bowl-20-Kali-x64-Internal.zip, run unzip -tq, and extract into a new directory. In bowl-kali run the following.

```bash
sha256sum -c SHA256SUMS && python3 accept.py && bash start.sh
```

Quit normally. For FUSE problems try **bash start.sh --extract**. Do not change namespace policy or sandboxing. Read the bundled checklist and use **python3 accept.py --manual** to record observations locally. Record unsupported checks separately. Earlier maintainer confirmation applies to an older version only.

Check the launcher and window icons, offline startup, focus, layering, scaling, normal exit, X11 and Wayland where available. Exercise 1024×768, 1280×720, 1366×768 and 1920×1080. Use keyboard only, then Orca, to check menu names, disclosure state, dialog focus return, validation errors, labels, table headers, workflow list alternatives, drag alternatives and announcement order. Try 100%, 125% and 150% desktop scaling, light, dark, increased contrast, reduced motion and page zoom. Verify Unicode in the terminal, file choosers, PDF, printer output and all local developer tools. Never paste real credentials into a diagnostic report.

No launcher registration is automatic. A user may add an application shortcut using the desktop environment's launcher editor, pointing at a stable absolute AppImage path and the approved icon. Remove that entry through the same editor. Do not change the system default. Remove only the test extraction and launcher after preserving desired reports. Saved downloads and regular profile data belong to the user.
