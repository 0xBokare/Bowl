# Install on Linux

Use a graphical Linux x64 session as a regular user. Kali Linux is the primary target. The reference machine has a Core i3-4130, 8 GB RAM and an SSD. These are test specifications, not guaranteed minimums. ARM builds and other operating systems are outside this candidate.

## Verify and launch

There is no approved public alpha download yet. Obtain the reviewed browser archive and its separate SHA-256 record from the maintainer. Compare the complete ZIP digest before extracting it into an empty directory. Open a terminal inside the extracted browser directory.

```bash
uname -m
sha256sum -c SHA256SUMS
```

Expect x86_64 and OK for every entry. A mismatch means stop and obtain a verified copy. A checksum inside an untrusted archive alone cannot establish authenticity. Give only your user execute permission, then start Bowl.

```bash
chmod u+x Bowl-0.0.1-linux-x64.AppImage
./Bowl-0.0.1-linux-x64.AppImage
```

## If launch fails

A portable AppImage may need FUSE support. If the system cannot mount it, use this fallback in an empty folder with the verified image. The first command unpacks the application. The second starts the same packaged program.

```bash
./Bowl-0.0.1-linux-x64.AppImage --appimage-extract
./squashfs-root/AppRun
```

- **Permission denied** — check execute permission and use an approved executable location. Leave mount policy intact.
- **Missing library** — use the distribution's supported packages or ask the system administrator. Never download a loose shared library.
- **Blank window** — start from a graphical desktop. Try the matching backend, for example `./Bowl-0.0.1-linux-x64.AppImage --ozone-platform=x11` under X11 or `--ozone-platform=wayland` under Wayland. Record compositor and scale if the problem persists.
- **Sandbox startup error** — stop and report the exact error privately. Never run as root or disable sandboxing.

## Optional menu shortcut

Place the image in a stable user-owned location. Use your desktop's menu editor to add Bowl with the absolute executable path and the included bowl-256.png icon. Refresh the menu if the icon is missing. No handler registration is needed.

## Update or remove

Close all instances. Keep a private offline backup of the entire profile and the previous image. Verify the replacement in a separate directory before updating the shortcut. On failure restore the matching old backup in isolation. Avoid opening a migrated profile with an older executable.

Remove the shortcut, AppImage and optional extracted directory to uninstall. This leaves profile data and saved files intact. To remove personal data separately, confirm the profile location with the maintainer first and back up anything you want to retain. Never delete a shared configuration directory.
