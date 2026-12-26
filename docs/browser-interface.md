# Browser interface

Fresh profiles open the minimal new-tab page, with developer tools hidden. Enter an HTTP(S) address or search using the configured engine. Ctrl+L selects the address. History/bookmark suggestions are local, keyboard-selectable, and absent in private mode. Enter navigates; Escape restores the committed URL. Click the connection icon for the observed completed-navigation state; HTTPS is not a guarantee that a site is trustworthy. Invalid TLS is still blocked.

Tabs have bounded favicons when available, generic icons otherwise, keyboard switching, and drag ordering. Ctrl+T opens a tab; Ctrl+W closes the active tab. The native browser menu includes history, bookmarks, settings, help, zoom and tool controls. Back/forward/reload and stop-loading use the actual active tab state. New tab shortcuts are local bookmarks, never suggestions from a third party.

Use Ctrl+Shift+E for workspace and Ctrl+backtick for terminal. F6 moves between address and terminal where available. See [workspace management](workspace-management.md), [clipboard behavior](clipboard-behavior.md), and [Phase 8 qualification](phase-8.md). Physical platform and browser-compatibility limitations remain.

## Phase 10.1
The toolbar shows transfer activity. Ctrl+J opens the [Downloads tab](download-manager.md). Site information shows origin, connection, limited permission and root cookie count; exact-origin storage deletion requires native confirmation. Settings startup mode and current website permission controls. Ctrl+Tab/Shift+Tab cycle, Ctrl+Shift+T reopens eligible normal root, Ctrl+H library, Ctrl+D bookmark, F11 native window fullscreen, existing find/zoom/workspace/terminal shortcuts preserved. Active audible/muted tab uses Chromium state; background badge informational. No decorative placeholder controls. Existing native floating/docked layout and bowl > prompt preserved.

## Phase 11 adaptive workspace
The browser menu now offers layout presets and new panel groups. Detach creates a native tool window. Independent auxiliary groups can overlay the page. See [workspace layout](workspace-layout.md).

![Browser-only native interface](assets/screenshots/browser-overview.webp)

![Developer preset](assets/screenshots/developer-layout.webp)

## Bowl 19.1

The fresh local new tab uses the selected provider and up to eight editable shortcuts. DuckDuckGo is the [fresh default](search-engines.md). Customize Bowl opens Appearance. Home and the bookmarks row are optional. Private tabs have a separate marker, suppress local suggestions and shortcuts and do not expose the extensions menu.

Right-click a tab for session pinning, deferred duplication and confirmed bulk closing. Open the extensions menu to review local packages, pin up to three session shortcuts or enter Extension Studio. Management and execution reviews remain separate. The connection button shows current origin, transport, supported site decisions and storage actions. A failed navigation offers recovery alongside Chromium's own error state.

Type one of these trusted destinations into the location or new-tab field.

- `bowl://newtab`, `bowl://settings`, `bowl://settings/appearance`, `bowl://settings/search`, `bowl://settings/privacy`, `bowl://settings/system`
- `bowl://history`, `bowl://bookmarks`, `bowl://downloads`, `bowl://extensions`, `bowl://about`, `bowl://help`

These commands open first-party controls while keeping the real location associated with the current tab. Settings has its own Back and Forward buttons. Browser reload and session restoration apply to eligible web content. Library groups history by day and bookmarks by folder, filters locally and shows more entries in batches. Downloads opens a session tab, or a private panel within the initiating private tab. See [preferences](settings.md), [keyboard reference](keyboard-shortcuts.md) and [acceptance](phase19.1-acceptance.md).
