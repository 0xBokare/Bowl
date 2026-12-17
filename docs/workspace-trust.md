# Workspace trust

Every opened/reopened project starts Restricted. Inspect and edit text without executing. Application-managed shell/interpreter creation, restart and Run File require explicit trust for the active project. Trust is an in-memory root-identity decision, not a persisted blanket allowlist. The project banner and Settings display trust state; trusting opens a native explanation/confirmation. Revocation immediately blocks future managed launch and requests termination of application-owned sessions. Closing/switching project also closes sessions. Confirmed actions and deliberately detached processes cannot be reversed or reliably contained.

The native System Terminal runs with the same permissions as the application user. Shell startup behavior, local programs and trusted scripts can access files, processes and networks outside the selected root. This is not a sandbox. Run as an ordinary non-root user. The restricted application-owned file explorer has its own root scope and does not make local processes root-restricted. Opening a project never runs its code. Remote webpages never receive the trusted local IPC bridge. Existing browser automation permissions, private sessions and denied hardware permissions remain independent.

See [architecture decision](adr-0002-native-terminal-trust-boundary.md) and [SDK boundary](sdk-roadmap.md).
