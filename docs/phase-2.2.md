# Phase 2.2 migration log

Baseline: 0cad7a617d34536ef3cb7c75ac68769e477b6122, verified main CI 49518935194. Feature branch only. Native core and sandboxed packaging are preserved.

Stage 1: resolved React 19.3.1, Vite 8.4.3, TypeScript 5.9.3, Tailwind 4.3.5, xterm 6.0.0, fit 0.11.0, search 0.16.0 and Zod 4.6.7. Electron 45.7.0 and builder 26.18.0 remain pinned. Candidate run 49523347610 passed npm ci. Lock artifact 16869539220 was downloaded and checksum-reviewed; 363 non-root entries including six bundled WASM dependencies without independent integrity entries (their parent package has integrity). Zod is the only unbundled production npm dependency; renderer dependencies will be bundled by Vite. Audit 12 existing development/build findings, production-only 0. npm Arborist failed in Vitest optional browser peer resolution; preserve node:test for now rather than force peer resolution. No audit fix --force.

Stage 2: separate trusted-process settings/library store, session policy and Zod IPC schemas. Persist only normal-session browsing history (URL query/fragment stripped), not private history or bookmarks. Add narrow typed bridge endpoints; existing registry and native browser engine unchanged. Tests and migration verification pending CI.

Stage 3: React/TypeScript renderer, local Vite production build, Tailwind utilities, xterm terminal, snapshot inspector, resize controls, browser library/settings workspaces and narrow clipboard/registry bridge. CJS native engine retained. CSP allows inline styles only for xterm/layout geometry; scripts remain local only, connections and frames denied. Tests pending CI.
