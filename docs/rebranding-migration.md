# Rebranding and compatibility

No automatic profile migration is introduced. The source package name zero-brouser and staged Electron productName Zero Brouser remain unchanged in this interim implementation because Electron's default userData can depend on application name. Internal executable, desktop-file ID, storage paths and explicit user-data-dir overrides remain unchanged. The visible desktop Name and window titles are separate. This avoids guessing which existing directory is authoritative.

Before changing these compatibility identifiers: use actual Phase 8 source and packaged profiles; determine default and custom path behavior in both builds, populate synthetic bookmarks/history/settings/layout/workflows/drafts/extensions and Chromium cookie/local storage, close all processes, make a permission-preserving offline backup, launch Phase 9 on the copy and compare. Test second-instance rejection and downgrade on an independent copy. Never migrate private data, ephemeral approvals, stale document references or tokens; never overwrite unrelated profiles. If migration becomes necessary, require explicit review, validated paths, backup and rollback.

No native upgrade/rollback or default-profile path equivalence has yet been proven. Do not run an unqualified build on the only copy of a real profile.
