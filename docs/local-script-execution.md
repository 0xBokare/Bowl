# Local script execution

Open a project, inspect the file, explicitly trust the root, save the file, then Run File. An informed native confirmation is required for a run. Supported extensions map to installed Python 3 (.py), Node.js (.js/.mjs/.cjs), Bash (.sh), Zsh (.zsh) or Fish (.fish). Run File uses a fixed executable and argument vector with the project root as cwd. The file revision and root are revalidated after the confirmation; no command-string interpolation. The process runs in a new real PTY and can accept interactive input. The System Terminal session selector shows exit status; Interrupt sends Ctrl+C; Close session requests cleanup. Restart an exited session explicitly. A trusted shell may also run arbitrary ordinary installed tools manually.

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
