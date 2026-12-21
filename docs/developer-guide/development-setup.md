# Development setup

Use a patched Node.js 22, npm and a graphical Linux x86_64 session. For contributions, branch from main. For Alpha 1 build reproduction, use the [build source](../alpha/notes.md) linked in the release notes.

```sh
git clone https://github.com/0xBokare/Bowl.git
cd Bowl
git switch -c docs/my-change
npm ci
npm start
```

`npm start` regenerates the icon and builds the local renderer with Vite, then starts Electron. The production renderer loads a local file, not a Vite development server. Source CJS remains in main/core; TypeScript strict checks apply to renderer/shared code. Use `npm run typecheck`, `npm run lint`, `npm test`. Follow [native testing](testing.md) before native commands. Use disposable profiles and fixtures; never use real secrets or weaken sandboxing.

Keep lockfile changes reviewed, do not run force audit fixes. No generated bundles or installed dependencies in commits. Read [source map](source-code-map.md), [architecture](architecture.md), [contribution guide](../../CONTRIBUTING.md).
