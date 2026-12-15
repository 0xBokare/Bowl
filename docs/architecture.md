# Architecture

```mermaid
flowchart TD
UI --> Preload --> IPC --> Registry --> Executor --> Tabs --> CDP --> Chromium
Executor --> References
```

Command definitions and lifecycle live in core/commands.cjs; scoped reference storage in core/references.cjs; isolated-world inspection and native dispatch in core/elements.cjs. Main still owns tabs and IPC; further modularization pending. Renderer has no Node access. Plain JS retained to avoid unverified build migration.
