# Contributing to Bowl

Run `python3 scripts/check-release-docs.py` from the repository root after editing public release guidance. Preserve historical reports and never move published tags.

During the alpha freeze, target focused fixes with disposable fixtures. Include exact revisions, a failing reproduction and regression evidence. Keep personal profiles and terminal logs out of reports.


Contributions should be small, source-grounded and compatible with the first-alpha feature freeze. Read [development setup](docs/developer-guide/development-setup.md), [architecture](docs/developer-guide/architecture.md), [source map](docs/developer-guide/source-code-map.md) and [security policy](SECURITY.md).

## Workflow

1. Open a focused issue for a reproducible bug or documentation gap; avoid posting vulnerability details publicly.
2. Branch from the maintainer-agreed reviewed base using a descriptive name such as docs/topic or fix/topic. Preserve stacked PR history.
3. Keep CommonJS main/core and typed renderer conventions; follow existing bounded schemas and scope checks. No unrelated feature expansion.
4. Use synthetic fixtures and disposable profiles. Never commit secrets, personal data, installed dependencies, generated bundles or private diagnostics.
5. Run npm ci, typecheck, lint, node tests and applicable native/package checks. Documentation: node scripts/docs-check.cjs. Record exact revision and actual results.
6. Open a focused draft PR with motivation, tests, security/compatibility impact, limitations and links. Do not bypass required review or CI.

Security-sensitive changes need controlled reproduction, threat analysis, regression and scope review. Never disable sandbox, certificate validation or authorization to make tests pass. Lockfile updates must be reviewed; no npm audit fix --force. Documentation claims need source/evidence and historical reports stay unchanged. Use genuine sanitized screenshots only. Maintainer separately authorizes merging, signing and publication.

[Code of conduct](CODE_OF_CONDUCT.md) · [Reporting](SECURITY.md) · [Current acceptance](docs/release/release-readiness.md).

## Reproduce a Linux change

Use the same Node 22 runtime as CI with npm and a non-root graphical session. Review scripts and the lock before installing.

```bash
npm ci
npm run typecheck
npm run lint
npm test
node scripts/docs-check.cjs
npm start
```

Follow CI for system dependencies and native fixtures before running `npm run package:linux`. Main owns privileged state, tabs and terminal PTYs. Preload exposes a limited bridge to the renderer. Changes to a command must preserve sender, document, review and budget checks. See [source map](docs/developer-guide/source-code-map.md), [architecture diagrams](docs/developer-guide/diagrams.md) and [handbook build](handbook/README.md). Add local regression coverage, update the relevant guide and submit a focused draft with reproduction and rollback instructions.
