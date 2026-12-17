# Local script execution

Open a project, inspect the file, explicitly trust the root, save the file, then Run File. An informed native confirmation is required for a run. Supported extensions map to installed Python 3 (.py), Node.js (.js/.mjs/.cjs), Bash (.sh), Zsh (.zsh) or Fish (.fish). Choose a compatible installed interpreter and a project-relative working directory (blank means the root; File folder selects the source file's parent). Run File uses a fixed validated executable and argument vector. The working directory and its identity are revalidated after native confirmation. The file revision and root are revalidated after the confirmation; no command-string interpolation. The process runs in a new real PTY and can accept interactive input. The System Terminal session selector shows exit status; Interrupt sends Ctrl+C; Stop process requests cleanup while retaining the exited session; Close session removes it. Restart an exited session explicitly. Application-managed execution always starts a new terminal; injecting a constructed command into an existing interactive shell is deliberately unsupported. A trusted shell may also run ordinary installed tools manually.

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
