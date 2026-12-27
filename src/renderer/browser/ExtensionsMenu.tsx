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
  selected,
  tabId,
  documentId,
  close,
  open,
  pins,
  pin,
}: {
  selected?: string;
  tabId: number;
  documentId: string;
  close: () => void;
  open: (id?: string, studio?: boolean) => void;
  pins: Shortcut[];
  pin: (entry: Shortcut) => void;
}) {
  const [review,plan]=useState<{command:string;summary:string}>();
  const [status,report]=useState('');
  const [busy,lock]=useState(false);
  async function run(line:string,prepare:boolean){
    lock(true);plan(undefined);report('');
    try{
      const r=resultSchema.parse(await window.zero.command(line,{tabId,documentId}));
      if(!r.ok||r.tabId!==tabId||r.documentId!==documentId)throw Error();
      if(prepare){
        const {command,approvalRequired,...details}=z.object({command:z.string(),approvalRequired:z.literal(true)}).passthrough().parse(r.data);
        const review=z.object({origin:z.string(),extensionName:z.string(),version:z.string(),capabilities:z.array(z.string()),steps:z.array(z.object({action:z.string()}).passthrough()),deadlineMs:z.number(),warning:z.string()}).parse(details);
        const actions=review.steps.map(({action,...args},i)=>[i+1+'.',action,...Object.entries(args).map(([k,v])=>k+' = '+v)].join(' '));
        plan({command,summary:[review.extensionName+' '+review.version,review.origin,review.capabilities.join(', '),...actions,'Time limit '+review.deadlineMs/1000+' s',review.warning].join('\n')});
      }else report('Extension completed. Open Extensions to inspect the result.');
    }catch{report('Unavailable. Check the page, extension status and permissions in Extensions.');}
    finally{lock(false);}
  }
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
        const list=entries.parse(r.data);set(list);
        if(selected&&list.installed.some(v=>v.enabled&&v.manifest.id===selected))void run('extension prepare '+selected,true);
        else if(selected)report('This shortcut is unavailable. Check Extensions.');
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
      <div role="status">{busy?'Working…':status}</div>
      {review&&<section><strong>Review extension action</strong><pre>{review.summary}</pre>
        <button onClick={()=>void run(review.command,false)}>Confirm reviewed action</button>
        <button onClick={close}>Cancel</button></section>}
      {!review&&(error
        ? "Extension list unavailable. Check the active tab."
        : !data
          ? "Loading…"
          : !data.installed.length
            ? "No installed extensions. Open extensions to review local packages."
            : data.installed.map(({ manifest, enabled, compatibility }) => {
                const pinned = pins.some((p) => p.id === manifest.id);
                return (
                  <div key={manifest.id}>
                    <button disabled={busy||!enabled||compatibility==='quarantined'} title="Review extension action" onClick={() => void run('extension prepare '+manifest.id,true)}>
                      <span aria-hidden="true" className="extension-initial">{manifest.name[0]}</span>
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
              }))}
    </section>
  );
}
