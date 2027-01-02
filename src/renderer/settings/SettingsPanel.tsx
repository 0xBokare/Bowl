import { categories as sections, section, type Section } from "./sections";
import { providers, defaultProvider } from "../../shared/navigation.mjs";
import type { Tool, About } from "../../shared/contracts";
import icon from "../assets/icon.svg";
import { Icon } from "../components/Icon";
const categoryIcons = {
  profile: "user", passwords: "lock", privacy: "shield", performance: "gauge",
  appearance: "theme", search: "search", default: "globe", startup: "home",
  languages: "globe", downloads: "download", accessibility: "access", system: "sliders",
  developer: "code", terminal: "terminal", automation: "workflow", extensions: "extension",
  reset: "reload", about: "info",
} as const;
import { useEffect, useState } from "react";
import { AutomationPanel } from "../automation/AutomationPanel";
import type { ProjectState } from "../../shared/local-contracts";
import type {
  Settings,
  Layout,
  ExpectedContext,
  SiteInfo,
} from "../../shared/contracts";
import { Identity } from './Identity';
export function SettingsPanel({
  page,
  currentIdentity,
  open,
  expanded,
  dock,
  initial,
  about,
  settings,
  save,
  layout,
  resetLayout,
  setSide,
  setTerminalSide,
  setPreset,
  context,
}: {
  page?: {go:(key:string)=>void;back:boolean;forward:boolean};
  currentIdentity?: import('../../shared/contracts').BrowserTab['identity'];
  open: (tool: Tool) => void;
  expanded: boolean;
  dock: () => void;
  initial: string;
  about?: About;
  settings: Settings;
  context?: ExpectedContext;
  save: (s: Settings) => Promise<boolean>;
  layout: Layout;
  resetLayout: () => void;
  setSide: (side: Layout["side"]) => void;
  setTerminalSide: (side: Layout["terminalSide"]) => void;
  setPreset: (preset: Exclude<Layout["preset"], "custom">) => void;
}) {
  const categories=sections.filter(([id])=>["developer","automation","terminal"].includes(id)===!page);
  const [site, setSite] = useState<SiteInfo | null>(null);
  useEffect(() => {
    let live = true;
    setSite(null);
    if (context)
      void window.zero
        .siteInfo(context)
        .then((v) => {
          if (live) setSite(v);
        })
        .catch(() => {});
    return () => {
      live = false;
    };
  }, [context?.tabId, context?.documentId]);
  const [project, setProject] = useState<ProjectState | null>(null),
    [trustError, setTrustError] = useState("");
  useEffect(() => {
    const refresh = () =>
      void window.zero
        .project({ action: "state" })
        .then((v) => setProject(v as ProjectState))
        .catch(() => {});
    refresh();
    return window.zero.onProjectChanged(refresh);
  }, []);
  const [problem, report] = useState("");
  const [homepage, editHome] = useState<string | null>(null);
  const [draft, setDraft] = useState(settings),
    [saving, setSaving] = useState(false);
  useEffect(() => setDraft(settings), [settings]);
  const [term, search] = useState(""),
    [confirm, reset] = useState(false);
  const [history, move] = useState<{ items: Section[]; i: number }>(() => ({
    items: [section(initial)],
    i: 0,
  }));
  const current = history.items[history.i]!;

  const query = term.toLowerCase().trim();
  const hits = categories.filter(([, name, tags]) =>
    query
      .split(/\s+/)
      .every((word) => (name + " " + tags).toLowerCase().includes(word)),
  );
  function go(key: Section) {
    search("");
    reset(false);
    if(page){page.go(key);return;}
    move((h) => ({
      items: [...h.items.slice(0, h.i + 1), key].slice(-40),
      i: Math.min(h.i + 1, 39),
    }));
  }
  useEffect(() => {
    move({ items: [section(initial)], i: 0 });
    search("");
    reset(false);
  }, [initial]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        search("");
        reset(false);
      }
      if (e.altKey && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if(page){page.go(e.key==="ArrowLeft"?"back":"forward");return;}
        const i = history.i + (e.key === "ArrowLeft" ? -1 : 1);
        if (i >= 0 && i < history.items.length) {
          move({ ...history, i });
          search("");
          reset(false);
        }
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [history]);
  function persist(next: Settings) {
    setDraft(next);
    setSaving(true);
    report("");
    void save(next)
      .then((ok) => {
        if (!ok) {
          setDraft(settings);
          report(
            "Could not save. Check the profile and pause active operations before changing zoom.",
          );
        }
      })
      .finally(() => setSaving(false));
  }
  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    persist({ ...settings, [key]: value });
  }
  const toggle = (
    key:
      | "showHome"
      | "showShortcuts"
      | "bookmarksBar"
      | "reduceMotion"
      | "highContrast"
      | "rememberHistory",
    label: string,
  ) => (
    <label className="pref-toggle">
      {label}
      <input
        type="checkbox"
        role="switch"
        checked={draft[key]}
        onChange={(e) => update(key, e.target.checked)}
      />
    </label>
  );
  const jump = (tool: Tool, label: string) => (
    <button type="button" onClick={() => open(tool)}>
      {label} →
    </button>
  );
  const theme = (
    <label>
      Theme
      <select
        aria-label="Theme"
        value={draft.followSystem ? "system" : draft.theme}
        onChange={(e) =>
          persist({
            ...settings,
            theme:
              e.target.value === "light"
                ? "light"
                : e.target.value === "dark"
                  ? "dark"
                  : settings.theme,
            followSystem: e.target.value === "system",
          })
        }
      >
        <option value="system">System</option>
        <option value="dark">Graphite Dark</option>
        <option value="light">Light</option>
      </select>
    </label>
  );
  const home = (
    <label>
      Homepage
      <input
        type="url"
        aria-label="Homepage"
        required
        maxLength={2048}
        value={homepage ?? draft.homepage}
        onChange={(e) => editHome(e.target.value)}
      />
    </label>
  );
  const entries: Record<Section, React.ReactNode> = {
    profile: (
      <>
        <p>
          Local profile · Settings stay on this computer. No sign-in required.
        </p>
        {current !== "appearance" && theme}
        <button type="button" onClick={() => go("appearance")}>
          Customize Bowl →
        </button>
      </>
    ),
    passwords: (
      <p>
        Bowl has no password vault or automatic form filling. Reviewed workflows
        exclude protected credentials.
      </p>
    ),
    privacy: (
      <>
        <Identity current={currentIdentity} settings={settings} save={save} />
        {toggle("rememberHistory", "Remember future browsing history")}
        <p>
          Private tabs skip history. Use Library to clear history and HTTP cache
          independently. Website clipboard access is restricted. Downloads
          require a native save dialog.
        </p>
        {jump("library", "Manage browsing data")}
        {jump("security", "Inspect cookie attributes")}{" "}
        <div className="settings-group">
          <h2>Website permissions</h2>
          <p className="muted">
            Separate from automation, workflow and extension permissions. Only
            the active document can hold a temporary notifications decision;
            unknown and device permissions are blocked.
          </p>
          <p role="status">
            {site?.origin || "No active website"} · Notifications:{" "}
            {site?.notification || "Unavailable"}
            {site?.expires
              ? " · expires " + new Date(site.expires).toLocaleTimeString()
              : ""}
          </p>
          <p>Camera: blocked · Microphone: blocked · Geolocation: blocked</p>
          {context && site?.origin && (
            <button
              type="button"
              onClick={() =>
                void window.zero
                  .siteReset(context)
                  .then(setSite)
                  .catch(() => setSite(null))
              }
            >
              Reset current site decision
            </button>
          )}
          <p className="muted">
            Camera, microphone, geolocation, website fullscreen, screen capture,
            clipboard APIs, USB, serial and Bluetooth remain blocked.
          </p>
        </div>
      </>
    ),
    performance: (
      <>
        <p>
          View memory, CPU and navigation samples on demand. No automatic tab
          suspension interrupts your work.
        </p>
        {jump("diagnostics", "Open Diagnostics")}
      </>
    ),
    appearance: (
      <>
        {current === "appearance" && theme}
        {toggle("showHome", "Show Home button")}
        {toggle("bookmarksBar", "Show bookmarks bar")}
        {toggle("showShortcuts", "Show new tab shortcuts")}
        {current !== "startup" && home}
      </>
    ),
    search: (
      <>
        <label>
          Default search engine
          <select
            aria-label="Search engine"
            value={draft.searchEngine}
            onChange={(e) =>
              update("searchEngine", e.target.value as Settings["searchEngine"])
            }
          >
            {Object.entries(providers).map(([id, p]) => (
              <option value={id} key={id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <p>
          Only submitted searches go to {providers[draft.searchEngine].name}.
          Suggestions come from local history and bookmarks.
        </p>
        <button
          type="button"
          onClick={() => update("searchEngine", defaultProvider)}
        >
          Reset search to DuckDuckGo
        </button>
      </>
    ),
    default: (
      <p>
        This portable build does not register system URL handlers. Manage your
        default browser in your Linux desktop settings.
      </p>
    ),
    startup: (
      <>
        {" "}
        <label>
          Startup
          <select
            aria-label="Startup session"
            value={draft.startupMode}
            onChange={(e) =>
              update("startupMode", e.target.value as Settings["startupMode"])
            }
          >
            <option value="new">Open a new tab</option>
            <option value="restore">
              Continue previous session (site roots only)
            </option>
            <option value="home">Open homepage</option>
          </select>
        </label>
        <p className="muted">
          Opt-in, normal tabs only; up to ten root URLs, no paths, queries,
          fragments or private tabs. Restores only after clean shutdown. Choose
          Open a new tab and save to clear saved session data.
        </p>
        {current === "startup" && home}
      </>
    ),
    languages: (
      <p>
        Browser controls are in English. Cloud translation and configurable
        dictionaries are unavailable.
      </p>
    ),
    downloads: (
      <>
        <p>
          Bowl always asks where to save each file. Review the destination
          before saving.
        </p>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("owl-downloads"))}
        >
          Open downloads
        </button>
      </>
    ),
    accessibility: (
      <>
        {" "}
        <label>
          Default page zoom · {Math.round(draft.defaultZoom * 100)}%
          <input
            aria-label="Default page zoom"
            type="range"
            min=".75"
            max="2"
            step=".25"
            value={draft.defaultZoom}
            onChange={(e) => update("defaultZoom", Number(e.target.value))}
          />
        </label>
        {toggle("reduceMotion", "Reduce motion")}
        {toggle("highContrast", "Increase contrast")}
        <p>
          Ctrl+L focuses the address bar. Use Tab and Shift+Tab to move and
          Escape to dismiss.
        </p>
        {jump("help", "Keyboard reference")}
      </>
    ),
    system: (
      <p>
        Electron isolates sites from the browser controls. Sandboxing stays
        enabled. Updates to this internal build are installed manually.
      </p>
    ),
    developer: (
      <>
        {" "}
        <div className="settings-group">
          <h2>Local workspace trust</h2>
          <p>
            {project?.root
              ? project.root.name +
                " · " +
                (project.root.trusted ? "Trusted" : "Restricted")
              : "No local project open"}
          </p>
          <p className="muted">
            Trust permits local processes to run with your normal OS
            permissions. Revoking trust stops application-owned script
            sessions, not completed effects or deliberately detached processes.
          </p>
          {project?.root && (
            <button
              type="button"
              onClick={() => {
                const root = project.root;
                if (root)
                  void window.zero
                    .project({
                      action: "trust",
                      id: root.id,
                      value: !root.trusted,
                    })
                    .then((v) => {
                      setProject(v as ProjectState);
                      setTrustError("");
                    })
                    .catch((e) => setTrustError(String(e.message || e)));
              }}
            >
              {project.root.trusted
                ? "Revoke project trust"
                : "Trust current project"}
            </button>
          )}
          {trustError && <p role="alert">{trustError}</p>}
        </div>{" "}
        <label>
          Workspace width · {draft.inspectorWidth}px
          <input
            aria-label="Workspace width"
            type="range"
            min="240"
            max="600"
            value={draft.inspectorWidth}
            onChange={(e) => update("inspectorWidth", Number(e.target.value))}
          />
        </label>{" "}
        <label>
          Dock side
          <select
            aria-label="Workspace dock side"
            value={layout.side}
            onChange={(e) => setSide(e.target.value as Layout["side"])}
          >
            <option value="right">Right</option>
            <option value="left">Left</option>
            <option value="top">Top</option>
            <option value="bottom">Bottom</option>
          </select>
        </label>
        <label>
          Layout preset
          <select
            aria-label="Layout preset"
            value={layout.preset}
            onChange={(e) => {
              if (e.target.value !== "custom")
                setPreset(
                  e.target.value as Exclude<Layout["preset"], "custom">,
                );
            }}
          >
            <option value="browser">Browser</option>
            <option value="developer">Developer</option>
            <option value="security">Security Analyst</option>
            <option value="automation">Automation</option>
            <option value="custom" disabled>
              Custom (current arrangement)
            </option>
          </select>
        </label>
        <button type="button" onClick={resetLayout}>
          Reset layout
        </button>
        <p className="muted">
          Ctrl+Shift+E toggles workspace. Ctrl+` toggles output. Dock and
          detach controls are in each tool header. Save or restore a custom
          layout from the browser menu.
        </p>
      </>
    ),
    terminal: (
      <>
        {" "}
        <label>
          Output font size · {draft.terminalFontSize}px
          <input
            aria-label="Output font size"
            type="range"
            min="11"
            max="24"
            value={draft.terminalFontSize}
            onChange={(e) => update("terminalFontSize", Number(e.target.value))}
          />
        </label>{" "}
        <label>
          Output height · {draft.terminalHeight}px
          <input
            aria-label="Output height"
            type="range"
            min="140"
            max="600"
            value={draft.terminalHeight}
            onChange={(e) => update("terminalHeight", Number(e.target.value))}
          />
        </label>
        <label>
          Output placement
          <select
            aria-label="Output dock side"
            value={layout.terminalSide}
            onChange={(e) =>
              setTerminalSide(e.target.value as Layout["terminalSide"])
            }
          >
            {["bottom", "left", "right", "top", "center"].map((side) => (
              <option key={side} value={side}>
                {side}
              </option>
            ))}
          </select>
        </label>
        <p>
          Run a saved Python or JavaScript file from Project. Ctrl+` toggles script output.
        </p>
      </>
    ),
    automation: (
      <p>
        Pair and revoke clients in the local service panel below. Review
        requests in the active document.
      </p>
    ),
    extensions: (
      <>
        <p>
          Review installation, permissions and activity in Extension Studio.
        </p>
        {jump("extensions", "Manage extensions")}
      </>
    ),
    reset: (
      <>
        <p>
          Restore appearance, search, homepage, page zoom and startup defaults.
          This clears the saved startup session. History, bookmarks, shortcuts,
          permissions, extensions and workflows are preserved.
        </p>
        {confirm ? (
          <>
            <button type="button" onClick={() => reset(false)}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                persist({
                  ...settings,
                  theme: "dark",
                  followSystem: true,
                  showHome: false,
                  bookmarksBar: false,
                  reduceMotion: false,
                  highContrast: false,
                  showShortcuts: true,
                  searchEngine: defaultProvider,
                  homepage:
                    new URL(providers[defaultProvider].base).origin + "/",
                  defaultZoom: 1,
                  startupMode: "new",
                });
                editHome(null);
                reset(false);
              }}
            >
              Confirm reset
            </button>
          </>
        ) : (
          <button type="button" onClick={() => reset(true)}>
            Restore browser defaults
          </button>
        )}
      </>
    ),
    about: (
      <>
        <p>Bowl {about?.version} · MIT · Linux x64</p>
        <p>
          Electron {about?.electron} · Chromium {about?.chromium}
        </p>
        <p>Browse. Script. Automate. Investigate.</p>
        {jump("help", "Documentation and notices")}
      </>
    ),
  };
  return (
    <section className="settings-workspace preferences">
      <header>
        <img src={icon} width="28" alt="Bowl" />
        <h1>{page?"Settings":"Toolbox preferences"}</h1>
        <label>
          <Icon name="search" />
          <input
            type="search"
            aria-label="Search settings"
            placeholder="Search settings"
            value={term}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && hits.length) go(hits[0][0]);
            }}
          />
        </label>
      </header>
      {problem && <p role="alert">{problem}</p>}
      <div className="pref-layout">
        <nav aria-label="Settings categories">
          {categories.map(([id, name]) => (
            <button
              key={id}
              aria-current={current === id && !query ? "page" : undefined}
              onClick={() => go(id)}
            >
              <Icon name={categoryIcons[id]} size={16} />{name}
            </button>
          ))}
          {page&&<button onClick={dock}><Icon name="workspace" size={16} />Toolbox preferences ↗</button>}
        </nav>
        <main key={current}>
          <select
            className="pref-mobile"
            aria-label="Settings category"
            value={current}
            onChange={(e) => go(section(e.target.value))}
          >
            {categories.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          {query && (
            <section className="pref-results">
              <h2>{hits.length} matching sections</h2>
              {hits.map(([id, name, tags]) => {
                const label = name + " · " + tags,
                  pos = label.toLowerCase().indexOf(query);
                return (
                  <button key={id} onClick={() => go(id)}>
                    {label.slice(0, pos)}
                    <mark>{label.slice(pos, pos + query.length)}</mark>
                    {label.slice(pos + query.length)}
                  </button>
                );
              })}
            </section>
          )}
          <div hidden={!!query}>
            <div className="pref-heading">
              <button
                disabled={page?!page.back:!history.i}
                aria-label="Previous settings category"
                onClick={() => {
                  reset(false);
                  if(page)page.go("back");else move({ ...history, i: history.i - 1 });
                }}
              >
                <Icon name="back" />
              </button>
              <button
                disabled={page?!page.forward:history.i === history.items.length - 1}
                aria-label="Next settings category"
                onClick={() => {
                  reset(false);
                  if(page)page.go("forward");else move({ ...history, i: history.i + 1 });
                }}
              >
                <Icon name="forward" />
              </button>
              <h2>{categories.find(([id]) => id === current)?.[1]}</h2>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (homepage !== null) {
                  try {
                    const u = new URL(homepage);
                    if (
                      !["https:", "http:"].includes(u.protocol) ||
                      u.username ||
                      u.password ||
                      u.href.length > 2048
                    )
                      throw Error();
                    persist({ ...draft, homepage: u.href });
                    editHome(null);
                  } catch {
                    report(
                      "Use an HTTP or HTTPS homepage without credentials.",
                    );
                  }
                } else persist(draft);
              }}
            >
              {categories.map(([id]) => (
                <div hidden={current !== id} key={id} className="pref-section">
                  {entries[id]}
                </div>
              ))}
              <button
                className="primary"
                type="submit"
                hidden={!["profile", "appearance", "startup"].includes(current)}
                disabled={saving}
              >
                Save settings
              </button>
            </form>
            <div hidden={current !== "profile" && current !== "automation"}>
              {expanded ? (
                current === "automation" && (
                  <button onClick={dock}>
                    Show page alongside pairing controls
                  </button>
                )
              ) : (
                <AutomationPanel />
              )}
            </div>
          </div>
        </main>
      </div>
    </section>
  );
}
