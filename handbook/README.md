# Build the handbook

Use Python 3.10+, Git and Pandoc with GFM input. From the browser root choose a new destination outside the checkout. A sibling SDK checkout with generated reference Markdown enables the combined edition.

```bash
python3 scripts/handbook.py ../preview ../sdk
python3 -m http.server 8080 --directory ../preview --bind 127.0.0.1
```

Open http://127.0.0.1:8080/ or open index.html offline. Omit the SDK argument for browser-only output. Nothing deploys. The static files use relative links for bundled articles. Supplementary source references and edit links require GitHub. No remote analytics, fonts or runtime libraries. Build only from reviewed Markdown. Local search uses a static full-text index. Tab to results or press / then Enter. Escape clears. The theme selection is local to the documentation origin.

VitePress would align with the browser's Vite tooling but require a second frontend dependency tree. Docusaurus would add React routing and a separate search setup. Material for MkDocs would add Python plugin and theme dependencies. This small handbook uses the existing Markdown and the system Pandoc executable for HTML and highlighting. No framework assets are redistributed. The tradeoff is maintaining navigation, focus and search behavior ourselves. Check keyboard focus, both themes, mobile overflow, copy fallback, anchors, previous and next links and SDK language buttons after editing.
