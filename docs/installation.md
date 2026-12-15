# Installation

## Source on Linux

Use Node.js 22+, npm and an ordinary non-root desktop session with Chromium/Electron system dependencies. Clone the repository, run npm ci, then npm start. The reviewed lock pins Electron 45.7.0 and electron-builder 26.18.0. For a local fixture, run python3 -m http.server 8000 --bind 127.0.0.1 --directory demo in another terminal. Automation on localhost still requires explicit user approval outside the integration harness.

## Experimental Linux x64 AppImage

Download and extract the [verified CI artifact ZIP](https://github.com/0xBokare/zero-brouser/actions/runs/49518072925/artifacts/16867516648). In the extracted directory:

```bash
chmod +x 'Zero Brouser-0.0.1.AppImage'
./'Zero Brouser-0.0.1.AppImage'
```

A compatible Linux AppImage runtime/FUSE environment and usable Chromium sandbox are required. The CI test launches the actual extracted AppImage with its sandbox helper correctly configured on the disposable Ubuntu runner; it does not establish that mounted AppImages work on every distribution. Never bypass sandboxing, run the browser as root or ignore a sandbox initialization error. Consult distribution-specific sandbox guidance or use the source build in a properly configured environment. This is not a signed stable release.

## Build and test

Run npm run lint, npm test and npm run test:desktop in a working graphical session. CI uses Xvfb with Openbox and a correctly configured Electron sandbox helper. npm run build produces dist/linux-unpacked. npm run package:linux requires squashfs-tools and generates the reviewed sandbox-preserving AppImage; it never publishes a GitHub release. CI run 49518072925 verified both packaged launches (AppImage in extracted mode).

## Phase 2.2 development branch

Check out phase-2.2/modern-ui-architecture, run npm ci, then npm start (builds the local renderer and original icon before launching Electron). Run npm run typecheck, npm run lint, npm test, npm run test:desktop, npm run build and npm run package:linux. Desktop regression requires X11/Xvfb, a window manager and xdotool; CI also uses scrot for full-window screenshots. Node 22.12+ is required by Vite 8; use a current Node 22 patch. No dev server is loaded into Electron. Existing sandbox and Linux packaging requirements still apply. Only download verified experimental CI artifacts; the Phase 2.2 candidate passed the expanded suite: [verified Linux x64 artifact](https://github.com/0xBokare/zero-brouser/actions/runs/49526785548/artifacts/16872635423). Extract the ZIP, chmod +x the AppImage, and launch it only in a supported Chromium sandbox environment. CI verified extracted launch; mounted portability remains unverified.
