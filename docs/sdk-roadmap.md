# SDK boundary and roadmap

Official repository: [0xOwl-SDK](https://github.com/0xBokare/0xOwl-SDK). Inspected empty at Phase 12 start; no commits, branches, packages or usable APIs were found. This repository is not changed by Phase 12.

Browser owns engine, browser tab/document lifecycle, element references, permission gateway and execution. The SDK will own client-side transport, schemas, language bindings, examples and compatibility tests. Existing script-api-contract.cjs is a prospective validation reference, not an exposed service.

Phase 13 prerequisites: versioned request/response protocol; explicit browser-side connection approval; per-client authenticated local transport; no public listener by default; least-privilege capability grants; tab/document binding; expiration and revocation; cancellation and bounded payloads; safe semantic operations and user approvals; no arbitrary eval or raw CDP; private-tab exclusions; threat model, negative tests and controlled local fixtures.

Phase 14: Python and JS/TS clients, pinned compatibility matrix, installation docs, client test doubles and native integration tests. Names and method signatures remain provisional. Local shell/interpreter processes receive no browser credentials or access automatically. No SDK publication or repository mutation is authorized.
