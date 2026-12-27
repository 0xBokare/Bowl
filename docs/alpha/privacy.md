# Privacy and alpha limits

## Before sharing a computer

Bowl keeps preferences, history, bookmarks and website data locally. There is no mandatory cloud account. The source review found no automatic product usage analytics or crash upload pipeline. Browsing still makes network requests. Entering a search sends terms to the selected search engine, initially Yandex on Alpha 1 and DuckDuckGo on the development branch. Sites can load third-party content.

Use Ctrl+Shift+N for an isolated private **tab** in the same main window. Private tabs are excluded from regular history and session restore. They cannot hide traffic from sites or network operators. Downloads, files, clipboard contents and commands run in a terminal can outlive a private tab.

## Permissions and retention

Inspect the site icon for the current origin. Review saved site decisions under Settings. Clear supported site storage with confirmation for the intended origin. Clearing history alone leaves cookies and downloads separate. Cookies can authenticate you. Do not copy them into reports. Review clipboard requests and use explicit copy and paste actions. Camera, microphone and geolocation remain disabled.

Local records and saved workflows can persist until removed. The terminal runs as you. Its shell may save command history. Open trusted folders only and never put credentials in commands or saved workflows. Automation starts disabled. Pair each client explicitly, grant only required operations, and stop or revoke it when finished. A revoked grant cannot undo dispatched effects.

## Developer tools

Extensions are local declarative definitions. Review permissions again on changes. Network capture is opt-in and bounded. Diagnostic summaries and redaction cannot detect every private string. Inspect reports before saving or sending them. Delete exported copies separately. Use synthetic data when reproducing bugs.

## What remains limited

One main window, root-only restoration, desktop-dependent PDF and printing support, limited keyboard and assistive technology testing, and experimental protocol v1. No executable Chromium extension compatibility. No guarantee of support for arbitrary sites or automatic updates. Unsigned builds need independent integrity checks. Security, accessibility, legal, naming and distribution reviews remain outstanding. Avoid sensitive production work.

[Report a security concern](../../SECURITY.md) · [Trust boundaries](../security/trust-boundaries.md)
