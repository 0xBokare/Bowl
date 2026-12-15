# Element engine

Each scan invalidates previous IDs, using tab ID, random document token, scan generation and element index. Navigation and debugger detach invalidate snapshots. Resolution rejects ambiguous names with candidate IDs. Actions resolve backend nodes into an isolated world and recheck connection, visibility, state and hit test. This is not atomic: page changes can race native input. Top-level DOM only; open shadow roots and frames are fixture cases but unsupported. Re-scan after DOM changes. Scan limit 1–500; element list accepts offset and count. No automatic DOM mutation monitoring yet.

Inspector results are accepted only if tab ID, document token and scan generation match the active view. The panel remains a snapshot. Field value and checkbox state are verified after dispatch. Native pointer delivery remains under investigation; no synthetic DOM click is used.
