# Phase 11 workspace layout (draft)

The workspace tool group and terminal group are independent; each can dock left, right, top or bottom. Choose an edge in the header or drag the title toward the work-area edge. Escape cancels; invalid drops leave placement unchanged. The preview is a compact geometry diagram in trusted chrome, not a full-page overlay. Splitters support pointer and keyboard resizing. A docked terminal remains mounted when changing edges.

The native browser menu provides Browser, Developer, Security and Automation presets and Save custom layout, Restore custom layout and Reset layout. A versioned bounded schema persists layout metadata, migrates older layouts and rejects invalid values. Dimensions use existing validated preferences. No terminal output, credentials, network payloads or browsing data are stored as layout metadata.

Detach opens a separate native BrowserWindow. Library, Settings and Help remain main-only. Native detach uses existing sandbox and renderer-role restrictions. Terminal maximize hides the native browser; restore reclaims the normal bounds. Reattachment recreates the renderer: raw scrollback, unsent input and transient component state do not transfer. Existing safe history rules apply.

The architecture has two groups, not arbitrary per-tool split/tab groups. In-window floating, center groups, full-geometry overlays and full multi-monitor recovery validation remain unresolved. CSS z-index cannot overlay a native WebContentsView. See [architecture](architecture.md) and [testing](testing.md).

### Native verification caveat
At c1848fa, native edge placement and presets/custom restore/maximize passed, but Escape cancellation failed and post-detach browser-only geometry differed from baseline. Compact-navigation focus also failed its regression assertion. Use the edge selectors as the currently verified placement path. See [testing](testing.md) for the exact run; these remain acceptance blockers.
