import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { resultSchema } from "../../shared/contracts";
const entries = z.object({
  installed: z.array(
    z.object({
      manifest: z.object({ id: z.string(), name: z.string() }),
      enabled: z.boolean(),
      compatibility: z.string(),
    }),
  ),
});
export type Shortcut = { id: string; name: string };
export function ExtensionsMenu({
  tabId,
  documentId,
  close,
  open,
  pins,
  pin,
}: {
  tabId: number;
  documentId: string;
  close: () => void;
  open: (id?: string, studio?: boolean) => void;
  pins: Shortcut[];
  pin: (entry: Shortcut) => void;
}) {
  const root = useRef<HTMLElement>(null);
  const [data, set] = useState<z.infer<typeof entries> | null>(null),
    [error, fail] = useState(false);
  useEffect(() => {
    let live = true;
    root.current?.focus();
    const dismiss = (e: PointerEvent) => {
      if (
        e.target instanceof Element &&
        !root.current?.contains(e.target) &&
        !e.target.closest("#extension-menu")
      )
        close();
    };
    document.addEventListener("pointerdown", dismiss, true);
    void window.zero
      .command("extension list", { tabId, documentId })
      .then((raw) => {
        if (!live) return;
        const r = resultSchema.parse(raw);
        if (!r.ok || r.tabId !== tabId || r.documentId !== documentId)
          throw Error();
        set(entries.parse(r.data));
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
      document.removeEventListener("pointerdown", dismiss, true);
    };
  }, [tabId, documentId]);
  return (
    <section
      className="extension-quick"
      aria-label="Installed extensions"
      tabIndex={-1}
      ref={root}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
          document.getElementById("extension-menu")?.focus();
        }
      }}
    >
      <header>
        <strong>Extensions</strong>
        <button onClick={() => open()}>Open extensions</button>
        <button onClick={() => open(undefined, true)}>Extension Studio</button>
        <button aria-label="Close extensions menu" onClick={close}>
          ×
        </button>
      </header>
      {error
        ? "Extension list unavailable. Check the active tab."
        : !data
          ? "Loading…"
          : !data.installed.length
            ? "No installed extensions. Open extensions to review local packages."
            : data.installed.map(({ manifest, enabled, compatibility }) => {
                const pinned = pins.some((p) => p.id === manifest.id);
                return (
                  <div key={manifest.id}>
                    <button onClick={() => open(manifest.id)}>
                      {manifest.name}
                    </button>
                    <span>
                      {compatibility === "quarantined"
                        ? "Quarantined"
                        : enabled
                          ? "Enabled"
                          : "Disabled"}
                    </span>
                    <button
                      title="Toolbar shortcut for this session"
                      disabled={!pinned && pins.length >= 3}
                      onClick={() => pin(manifest)}
                    >
                      {pinned ? "Unpin" : "Pin"}
                    </button>
                  </div>
                );
              })}
    </section>
  );
}
