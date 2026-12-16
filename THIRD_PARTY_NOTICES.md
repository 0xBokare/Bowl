# Third-party notices — inventory preparation

0xOwl project code: MIT, see LICENSE. This is a preliminary index, not a complete legal notice bundle. Preserve all upstream license texts and notices; the project license does not relicense dependencies.

- Electron 45.7.0: [upstream license](https://github.com/electron/electron/blob/main/LICENSE), MIT; distributed archive includes upstream notices that must remain intact.
- Chromium: [upstream license](https://chromium.googlesource.com/chromium/src/+/main/LICENSE), multiple additional third-party licenses. Preserve the actual packaged Chromium notices; inspect exact version.
- Embedded Node.js: [upstream license and notices](https://github.com/nodejs/node/blob/main/LICENSE), including bundled dependencies.
- AppImage type2-runtime: [upstream project](https://github.com/AppImage/type2-runtime), exact tag 20251108; inspect actual runtime distribution license and bundled dependencies; do not assert license based on name.
- Runtime JS and renderer: derive exact versions from package-lock.json, runtime-inventory.json, actual renderer modules and npm SPDX. The full installed npm graph includes build-only packages, not all distributed.
- Native libraries, ASAR resources, fonts, icons, demos and documentation assets: exact files, version/supplier/attribution and redistribution obligations still require review.

No legal approval. Retain editable original artwork and deterministic icon generation. Before distribution, reconcile actual extracted candidate with SPDX and upstream notices and include all required notices in distributed package. 
