# Bowl interface system

Use the top-view Bowl assets and bundled SVG icons. Keep the tab strip at 38 px, toolbar at 44 px, location field at 34 px and navigation controls at 32 px. The optional bookmarks row and contextual panels take space only while visible. Never position trusted controls over a live WebContentsView without reserving space in the layout.

The last stylesheet, `src/renderer/styles/browser.css`, defines semantic surface, field, border, selected, action, contrast and motion variables. Use pills for search and short actions, modest rounding for groups and a visible keyboard focus ring. Keep 13 px labels, 14 px body text and a 760 px reading measure. Preferences switch from category rail to a labeled select in narrow containers. Retain Graphite developer panels, native Linux menus, platform consent dialogs and terminal text metrics.

Use native captures from [interface qualification](phase19.1-acceptance.md) to check changes. Exercise both color schemes, reduced motion, high contrast and all four window sizes. Never derive trusted icons, permission text or button markup from page HTML.
