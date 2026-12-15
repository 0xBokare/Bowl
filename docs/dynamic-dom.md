# Dynamic DOM monitoring

`page watch start` installs a MutationObserver in the selected isolated world. It observes bounded open roots, structural/text mutations and relevant attributes, debounces dirty notifications at 250 ms and expires after five minutes. `page watch status` reports active/dirty state; `page watch stop` disconnects the observer and removes its binding. Navigation, debugger detach, frame detach and tab closure invalidate monitoring. A dirty signal clears old references rather than silently remapping them. `element refresh` creates a new scan. In the inspector auto-refresh is opt-in, active-workspace-only and debounced; busy scans are not duplicated.

It is not a complete live DOM mirror: CSS-only changes, transitions, attached roots without observed mutations, closed roots, off-limit trees and background throttling are limitations. Recheck action-time state. Watch does not authorize interactions.

Observer roots are disconnected before rebuilding the bounded observation set. A missing binding stops the observer rather than repeatedly invoking an unavailable callback.
