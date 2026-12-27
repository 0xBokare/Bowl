# Scripts workspace

On the development branch, the Scripts panel contains two editors.

- **Field script** discovers named form controls. Press **Run** to apply the visible calls once, with no intermediate approval dialogs. **Stop** cancels pending work. Follow the [walkthrough and limits](field-scripts.md).
- **JavaScript drafts** supports local editing, syntax highlighting, API suggestions, compile-only syntax checks, search, save, duplicate, delete and draft JSON import or export. Suggestions are illustrative. Import never executes code. The maximum source size is 32 KiB and the library holds up to 50 drafts or 2 MB.

The local draft library does not save the field editor. Private tabs cannot use either editor. For a reusable plan with conditions and loops, use [Workflows](workflow-node-reference.md). For runtime boundaries see [scripting status](reference/scripting-status.md).
