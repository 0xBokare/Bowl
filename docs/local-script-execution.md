# Local script execution

> Historical instructions. On the current branch use [Project, Output and the external CLI](script-runner.md). The embedded console and shell have been removed.

See [Run a saved script](script-runner.md) for the current Python and Node runner. The interactive shell and browser command console have been removed.

Example local Python file:
```python
from pathlib import Path
print([p.name for p in Path(".").iterdir()])
```

Example local Node file:
```javascript
import { readdir } from "node:fs/promises";
console.log(await readdir("."));
```

These are local filesystem examples, not SDK/browser automation. No automatic installation, download execution, project-task activation or browser credentials. Workspace trust is consent, not isolation. The controlled explorer rejects escapes but a user-authorized local program can use the full OS account permissions.

## Phase 12.2 explicit interpreter path

The Custom interpreter control accepts a user-entered absolute executable path, including the explicit Use .venv path option for Python. It does not auto-discover or execute project binaries. Workspace trust, focused main renderer, supported file/profile, saved revision, root-scoped cwd and explicit native confirmation remain required. Confirmation includes the selected and resolved executable; identity is rechecked before launch and on restart. The lexical path is preserved so a Python venv symlink retains its environment semantics. A changed executable requires a newly authorized Run File action. Custom executables can be arbitrary local code with the user's privileges; validation is not a sandbox or a guarantee of interpreter semantics, and same-user TOCTOU races remain possible. Manually activated shell environments work independently of managed Run File.
