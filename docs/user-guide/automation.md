# Choose an automation tool

| Task | Where to start |
|---|---|
| Fill, clear, select or toggle named fields | [Scripts → Field script](../field-scripts.md) |
| Run a saved Python or Node program | [Project → Run on active tab](../authorized-testing.md) |
| Run the same file outside Bowl | [Linux launcher](../script-runner.md) |
| Save and review a sequence of browser steps | [Workflows](workflows.md) |

**Find fields** lists supported actions for uniquely named controls. Repeat discovery after navigation or a page change. Ambiguous, stale and sensitive targets are restricted. Closed shadow roots and unauthorized frames stay outside the inspection boundary.

A field script supports up to twelve calls after you press Run. It does not require a prompt for each line. Project trust, SDK pairing, workflow reviews and export dialogs are separate. Review results before repeating a write. Stop cannot reverse a committed operation.

Use [targeting](../element-targeting.md), [frames](../frame-automation.md) and [permissions](../automation-permissions.md) for more detail.
