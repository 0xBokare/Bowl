# Security policy

**Alpha 2 candidate · 0.1.0-alpha.2** (unpublished). The Linux build is `Bowl-0.1.0-alpha.2-linux-x86_64.AppImage`. It includes the field script editor, dropdown checks before editing, better session restoration and a terminal divider fix. Review extensions again before enabling them. Alpha 1 extension manifests need an exact version update. Verify candidate files with the SHA256SUMS provided alongside them. The published Alpha 1 checksums apply only to Alpha 1 downloads.

Bowl 0.1.0-alpha.1 is a public, unsigned Linux x86_64 alpha. Use synthetic data and disposable profiles. Independent security assessment remains pending. No bug bounty, stable support period or guaranteed response time is offered.

## Reporting a vulnerability

Check the [Security tab](https://github.com/0xBokare/Bowl/security) for **Report a vulnerability**. If that option is absent, ask [0xBokare](https://github.com/0xBokare) for a private contact route without disclosing the issue. Never post exploit details or sensitive data in public issues.

In a verified private channel, include the package version, platform, affected component, minimal reproduction using synthetic data and expected versus observed behavior. Include the artifact SHA-256 when available. Omit passwords, pairing codes, cookies, tokens, endpoint paths, real browsing history and unsanitized logs.

Keep sandboxing and explicit session approval enabled. Never automatically replay an interaction after an uncertain result. The [release notes](docs/alpha/notes.md) identify the source corresponding to the published binaries.

## Boundaries

Remote guest WebContentsView has Chromium sandbox, context isolation, web security and no privileged preload/Node integration. Local trusted IPC validates exact sender/main frame, schema, role and document scope. Native interactions and file operations use explicit review; declarative workflows and extensions have bounded capability-scoped execution. Production website permission grants are notifications only under narrow scope; camera/mic/geolocation explicitly deferred, display capture and independent hardware selection denied. No executable JS or arbitrary extension runtime.

Residual risks: native input races, untrusted page text, plaintext local profile, incomplete component/advisory review, irreversible dispatched actions, driver/platform differences. Private browsing is not anonymity. Do not use real sensitive accounts in experimental builds. Full/prod npm audit zero at a verified revision is not native vulnerability assurance.

[Threat model](docs/security/threat-model.md) · [Permissions](docs/security/permissions.md) · [Trust boundaries](docs/security/trust-boundaries.md) · [Internal review](docs/security-review-phase-10.5.md) · [Release gates](docs/release/final-acceptance.md).

Historical security policy: [exact prior revision](https://github.com/0xBokare/Bowl/blob/f68ac8bc91ccbbd38c760f28abd06f7789fcc7c9/SECURITY.md).
