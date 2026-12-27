# Scripting status

The development build supports a [field script](../field-scripts.md) through the trusted Scripts workspace. Run authorizes only the displayed calls on the active document. The [parser](../../src/core/field-script.cjs) converts literal arguments to workflow v2 steps. The [gateway](../../src/main/permissions/workflow-gateway.cjs) checks targets before running and binds each operation to a live control. The [permission gateway](../../src/main/permissions/authorization.cjs) consumes a single internal action at a time. External clients cannot use these approvals.

General JavaScript execution remains disabled. The console commands `script status`, `script stop`, `script prepare` and `script run` describe the deferred JavaScript runtime. Use the Field script panel's **Stop** button to cancel field calls. Local draft validation only checks syntax.

[Draft validation](../../src/core/script-drafts.cjs) · [Library IPC](../../src/main/ipc/script-library.cjs) · [Isolation decision](../adr-0001-script-runtime.md) · [Editor](../script-editor.md)
