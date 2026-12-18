# DOM inspection candidate

Open Elements → Explore on an enabled regular HTTP(S) page. Find accepts a tag, #id, .class, tag.class, tag#id or //tag. Text uses case-insensitive substring matching on visible direct text and safe attributes. Pick enters native inspection for up to 20 seconds. Escape cancels. Select a row, drill into children or move to parent. Use selector → Preview, check uniqueness and copy the JSON into a v2 target. Save and review again. Preview refreshes the control scan. Read-only node handles cannot click or fill. Use reviewed controls for interactions.

Run `dom children`, `dom find #submit` or `dom search "Submit"` in Bowl. Pass the returned node ID to dom inspect, parent, children, siblings, ancestors, attributes, text, html, box, style, accessibility, selector or highlight. Use dom highlight clear to hide. Use dom watch with a node, dom changes and dom watch stop for a 30-second changes counter. Tables, links, forms and lists commands discover candidates. Existing extract commands handle data export. Use frame list and the existing frame selector for supported documents. Open shadow roots are traversed. Closed roots and opaque frames remain inaccessible.

Limits include 20 rows, 160 characters per field, 64 levels, 1024 weak references per scope, six recent scopes per isolated world and a 60 ms traversal target checked between nodes. A partial page with more set is inconclusive. Narrow the search. Refresh after detachment or navigation. Child counts include filtered positions. Markup is a projected opening tag and direct text. Accessibility hints use explicit attributes and a subset of native semantics. Use Elements for Chromium control names.

## Protocol v1 extension

Probe dom.support with metadata. Older peers may return UNSUPPORTED_METHOD. Request dom when pairing for dom.read with op, optional query, ref and offset. Additional methods dom.style, dom.accessibility and dom.highlight take ref and require dom plus styles, accessibility or highlight respectively. All return document, frame scope, rows, more and details except support which returns version and pageSize. The generated schema defines exact field limits. Existing 20 s request deadline, request.cancel, session quotas and document revocation apply. A dispatched overlay may remain for 1.2 seconds. Invalid requests, missing grants and stale elements fail closed. No SDK picker, watch, frame switching or new write authority.

## Qualification

Local typecheck, workflow tests and command documentation passed. Hosted runs and artifacts are tracked in the Phase 16 draft PR. Physical testing, independent security and accessibility reviews remain open. No release authorization.
