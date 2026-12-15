# Architecture

```mermaid
flowchart TD
UI --> Preload --> IPC --> Registry --> Executor --> Tabs --> CDP --> Chromium
Executor --> References
```

Command definitions and lifecycle live in core/commands.cjs; scoped reference storage in core/references.cjs; isolated-world inspection and native dispatch in core/elements.cjs. Main still owns tabs and IPC; further modularization pending. Renderer has no Node access. Plain JS retained to avoid unverified build migration.

## Phase 2.2 incremental architecture

- src/main.cjs: Electron lifecycle, WebContentsView/tab controller and existing command registration; CJS retained to preserve verified engine behavior.
- src/main/browser/viewport.cjs: window-clamped view geometry; src/main/ipc/contracts.cjs and handlers.cjs: Zod requests and trusted sender/frame registration; src/main/permissions/authorization.cjs: explicit scoped automation confirmation; src/main/sessions/security.cjs: session permission/download denial; src/main/settings/store.cjs: atomic local persistence.
- src/preload.cjs: fixed command, bounds, state, settings, library, registry and clipboard bridge; no raw IPC or CDP exposed.
- src/renderer/layouts, browser, inspector, terminal, settings, components and styles: strict TypeScript/React UI bundled by Vite into src/renderer-dist. Tailwind utilities and design tokens; xterm fit/search addons. The native viewport is aligned to the DOM placeholder by measured bounds and hidden for local settings/library workspaces.
- src/shared/contracts.ts: typed tab, result, command, settings, library, snapshot and bridge contracts with runtime response validation. src/shared/terminal.mjs: sanitization, completion and safe-history policy. Existing src/core modules remain the authoritative native engine.

Local renderer never loads a Vite dev server. Results carry operation, tab, document and scan generation identity; state revisions reject out-of-order updates. Full reference IDs remain non-reusable. Native browser actions, security boundaries and AppImage repack are not replaced. Main/preload/core CJS migration is deliberately incremental; strict typecheck currently covers renderer/shared TypeScript.
