# Element targeting

Scan first, then use the shorter opaque alias or an exact name. Explicit semantic descriptions use `"role=button;name=Submit"`; multiple matches produce AMBIGUOUS rather than selecting one. Aliases contain a process-random prefix and monotonic counter, with full internal tab/document/scan/frame metadata. They never retarget within a running process. Rescans and invalidation reject old aliases. Semantic waits can discover elements that do not yet exist, within bounded search limits; semantic descriptions are not universally persistent. No arbitrary CSS or JavaScript supplied by the caller. Supported action hints are provisional; actual interaction verifies state and identity.

Semantic waits reject incomplete discovery with DISCOVERY_LIMIT rather than asserting absence or uniqueness from a truncated search. Use a scoped reference or select a narrower supported frame.
