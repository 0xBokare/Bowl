# Integrated source-code editor

Project files open in CodeMirror 6, a modular offline editor with syntax parsing, line numbers, selection, indentation, undo/redo, search/replace and basic completions. It is lazy-loaded only when the Project tool opens. Existing browser Scripts drafts are distinct and remain compile-only.

Supported syntax modes: Python, JavaScript/TypeScript, JSON, HTML, CSS, Markdown, shell (legacy stream syntax), YAML and plain text fallback. No LSP, debugger, project plugin execution or project-defined configuration is loaded. File content is text, never a privileged HTML/JS view.

Use editor tabs, Ctrl+S to Save, Ctrl+Z / Ctrl+Shift+Z for undo/redo, Ctrl+F for CodeMirror search. A dot marks modified buffers. Choose font size and wrapping in editor controls. Save As takes a project-relative destination and refuses an existing file. Reload checks the current disk bytes; modified buffers require explicit discard or Save As first. Close only saved/reloaded tabs. Up to twelve 1 MiB UTF-8 buffers. Undo/redo history belongs to the mounted editor instance; switching tabs or recreating the panel does not promise full history preservation. Files are not auto-saved. External file changes are checked at save and explicit reload, not continuously watched.

CodeMirror was selected over Monaco to avoid adding a full worker/language-service stack; startup and actual resource use must be measured rather than inferred from this choice. The exact versions are in the generated package-lock; no remote scripts or editor extensions are loaded. 
