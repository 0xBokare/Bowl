# Semantic automation

For simple form editing on the development build, follow [Run a field script](../field-scripts.md). For external Python and Node clients, see [SDK field approvals](../sdk-field-sessions.md).

## Browser console

Scan the current document, list references, then inspect one by its opaque ID. References bind tab, document, generation and frame; old references must never retarget. Exact role/name selectors use the supported form `"role=button;name=Submit"`, not caller-supplied CSS/JS. Ambiguity or incomplete discovery fails closed. Use supported same-origin frame catalog; cross-origin/closed shadow trees are restricted.

```text
bowl > open http://127.0.0.1:8000/
bowl > page scan
bowl > element search "Submit"
bowl > wait visible "role=button;name=Submit" 5000
```

Only on the controlled fixture, inspect and review the target before dispatch. Native confirmations cover interaction; eligible focus/hover/scroll can use bounded reviewed sessions (up to 12 actions/60 seconds); sensitive click/typing/key/select and exports retain independent reviews. Private reusable sessions are denied. Changes of tab, document, scope, abort or explicit revoke invalidate authority. Review does not prove business intent or prevent all hostile DOM races.

[Targeting](../element-targeting.md) · [Frames](../frame-automation.md) · [Dynamic DOM](../dynamic-dom.md) · [Permissions](../automation-permissions.md) · [Registry](../reference/terminal-commands.md).
