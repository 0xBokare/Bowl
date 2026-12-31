# Settings

[Alpha 2 installation, Graphite navigation and CLI setup](alpha-2.md)

Open Settings from the browser menu or type `bowl://settings/search` in the location bar. Filter by category or keyword, then press Enter to visit the first result. Escape clears the filter. Alt+Left and Alt+Right move through category history. At narrow widths use the category selector. Changes to toggles and lists save immediately. Choose **Save settings** after editing the homepage.

| Category | Available behavior and boundaries |
| --- | --- |
| You and Bowl | Local profile, theme and customization. No required account or cloud sync. |
| Autofill and passwords | Explains the absence of a password vault and automatic filling. |
| Privacy and security | Browser Identity, future history, site decisions and restrictions. Clear browsing records in Library. |
| Performance | Opens on-demand diagnostics. No automatic suspension of active jobs. |
| Appearance | Desktop or explicit theme, Home, homepage, bookmarks bar and shortcuts. |
| Search engine | Four built-in providers and a separate [search reset](search-engines.md). |
| Default browser | Linux integration guidance. Portable builds do not register handlers. |
| On startup | New tab, approved homepage or up to ten normal site roots. |
| Languages | English interface. Translation and custom dictionaries unavailable. |
| Downloads | Opens download controls. Each save uses a destination prompt. |
| Accessibility | Page zoom, contrast, reduced motion and keyboard help. |
| System | Isolation and runtime information. No security override. |
| Extensions | Opens local package management and developer tools. |
| Reset settings | Requires confirmation. Restores display, search, homepage, startup and zoom defaults. Clears startup restore data. |
| About Bowl | Application and runtime versions, license and help. |

Switching providers leaves startup and homepage alone. Settings are protected shell views. They do not become remote automation targets. Use the API button to pair alongside a normal, active, visible HTTP(S) document. If a target is obscured, restore its visibility before requesting a fresh review.

## Browser Identity

Open Privacy and security → Browser Identity. Choose a profile and Apply, then open a new regular tab. Existing tabs keep their identity. Check the active tab label and Copy effective User-Agent. Restore default clears the saved custom value. The setting is stored locally in plain text. Never put secrets in it.

Chromium uses the installed engine version on Linux x64. Bowl adds its product token. Chrome and Edge simulate product formatting. Firefox, Safari and Opera are fixed historical test examples. These profiles change the UA string only. They do not install a different engine, alter Chromium client hints or guarantee website access. Custom accepts 1–512 printable ASCII characters without surrounding spaces. Private tabs always use the Chromium default. There are no per-site rules or background profile downloads. Reviewed source updates replace the offline profiles in [identity.cjs](../src/main/browser/identity.cjs) and [identities.json](../src/shared/identities.json).

## Independent tab on the development branch

The browser menu, Customize Bowl and supported bowl://settings routes open a singleton Settings tab. Category history is bounded to 40 entries. Closing returns to the preceding tab when available. The shell renders Settings without giving a website a privileged preload. Switching tabs interrupts document authorization. Return to the visible website and review again.

Developer tools, Output and Automation are managed under Toolbox preferences. Select the API action on a regular website for pairing. The terminal layout identifier refers to script output only. No system shell is embedded.
