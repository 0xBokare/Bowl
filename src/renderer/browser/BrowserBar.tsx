import { type Shortcut } from "./ExtensionsMenu";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import logo from "../assets/icon.svg";
import lightLogo from "../assets/icon-light.svg";
import { Icon } from "../components/Icon";

import type {
  BrowserState,
  BrowserTab,
  Settings,
  Library,
  Tool,
  SiteInfo,
} from "../../shared/contracts";
type Props = {
  state: BrowserState;
  active: BrowserTab | undefined;
  settings: Settings;
  library: Library;
  run: (line: string) => Promise<void>;
  navigate: (url: string) => void;
  bookmark: () => void;
  toggleInspector: () => void;
  toggleTerminal: () => void;
  launch: (id?: string, studio?: boolean) => void;
  selectTool: (tool: Tool) => void;
};
import {
  direct,
  addressTarget,
  shellTarget,
  promptFor,
} from "../../shared/navigation.mjs";
export { addressTarget };
export function BrowserBar({
  state,
  active,
  settings,
  library,
  run,
  navigate,
  bookmark,
  toggleInspector,
  toggleTerminal,
  launch,
  selectTool,
}: Props) {
  const [quick, showQuick] = useState(false),
    [pins, setPins] = useState<Shortcut[]>([]);
  const dragging = useRef<number | null>(null),
    keyboardTab = useRef<number | null>(null);
  const [address, setAddress] = useState(""),
    [suggest, setSuggest] = useState(false),
    [selected, setSelected] = useState(-1),
    [menu, setMenu] = useState(false),
    [siteInfo, setSiteInfo] = useState(false),
    field = useRef<HTMLInputElement>(null),
    tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    field.current?.setCustomValidity("");
    setAddress(active?.url === "about:blank" ? "" : active?.url || "");
    setSuggest(false);
    setSelected(-1);
    setSiteInfo(false);
  }, [active?.id]);
  useEffect(() => {
    if (document.activeElement !== field.current) setAddress(active?.url || "");
  }, [active?.url]);
  useLayoutEffect(() => {
    const selectedTab = tabs.current?.querySelector<HTMLButtonElement>(
      "[aria-current=page]",
    );
    selectedTab?.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (keyboardTab.current !== null && keyboardTab.current === active?.id) {
      keyboardTab.current = null;
      selectedTab?.focus();
    }
  }, [active?.id]);
  useEffect(() => {
    const dismiss = () => {
      setSuggest(false);
      setSelected(-1);
    };
    window.addEventListener("blur", dismiss);
    return () => window.removeEventListener("blur", dismiss);
  }, []);
  const [findOpen, setFindOpen] = useState(false),
    [findText, setFindText] = useState(""),
    [findResult, setFindResult] = useState<{
      matches: number;
      activeMatchOrdinal: number;
    } | null>(null),
    findField = useRef<HTMLInputElement>(null),
    findEpoch = useRef(0);
  useLayoutEffect(() => {
    if (findOpen) findField.current?.focus();
  }, [findOpen]);
  const closeFind = () => {
    findEpoch.current++;
    setFindOpen(false);
    setFindText("");
    setFindResult(null);
    if (active)
      void window.zero
        .clearFind({ tabId: active.id, documentId: active.document })
        .catch(() => {});
  };
  useEffect(() => {
    findEpoch.current++;
    setFindOpen(false);
    setFindText("");
    setFindResult(null);
  }, [active?.id, active?.document]);
  useEffect(() => {
    const open = () => {
      if (active?.url && active.url !== "about:blank" && !active.busy) {
        setFindOpen(true);
        findField.current?.focus();
      }
    };
    window.addEventListener("owl-find", open);
    return () => window.removeEventListener("owl-find", open);
  }, [active?.id, active?.document, active?.url, active?.busy]);
  const find = async (text: string, direction: "new" | "next" | "previous") => {
    if (!active) return;
    const epoch = ++findEpoch.current;
    try {
      const result = await window.zero.findPage(
        { text, direction },
        { tabId: active.id, documentId: active.document },
      );
      if (epoch === findEpoch.current) setFindResult(result);
    } catch {
      if (epoch === findEpoch.current) setFindResult(null);
    }
  };
  useEffect(() => {
    if (!findOpen || !findText) return;
    const timer = setTimeout(() => void find(findText, "new"), 150);
    return () => clearTimeout(timer);
  }, [findOpen, findText, active?.id, active?.document]);
  const [downloadsOpen, setDownloadsOpen] = useState(false),
    [site, setSite] = useState<SiteInfo | null>(null),
    [downloadCount, setDownloadCount] = useState(0);
  const siteButton = useRef<HTMLButtonElement>(null),
    sitePanel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (siteInfo) sitePanel.current?.focus();
  }, [siteInfo]);
  const closeSite = () => {
    setSiteInfo(false);
    siteButton.current?.focus();
  };
  const popup = async(kind:'downloads'|'extensions',selected?:string,full=false) => {
    const anchor=document.getElementById(selected ? 'extension-menu' : kind==='downloads'?'downloads-button':'extension-menu');
    if(!active||!anchor)return;
    const box=anchor.getBoundingClientRect();
    setDownloadsOpen(kind==='downloads');showQuick(kind==='extensions');
    try {
      const result=await window.zero.toolbar({kind,anchor:{left:Math.floor(box.left),top:Math.floor(box.top),right:Math.ceil(box.right),bottom:Math.ceil(box.bottom)},selected,full,pins:active.private?[]:pins,theme:settings.theme,x:Math.round(box.right),y:Math.round(box.bottom+5),tabId:active.id,documentId:active.document});
      if(typeof result==='string')launch(undefined,result==='studio');
      else if(result)setPins(prev=>prev.some(v=>v.id===result.id)?prev.filter(v=>v.id!==result.id):[...prev,result].slice(0,3));
      else if(!full)anchor.focus();
    } catch {anchor.focus();}
    finally {setDownloadsOpen(false);showQuick(false);}
  };
  useEffect(() => {
    let live = true,
      epoch = 0;
    const refresh = () => {
      if (!active) return;
      const n = ++epoch;
      void window.zero
        .downloads(null, { tabId: active.id, documentId: active.document })
        .then((rows) => {
          if (live && n === epoch)
            setDownloadCount(rows.filter((r) => r.active).length);
        })
        .catch(() => {
          if (live && n === epoch) setDownloadCount(0);
        });
    };
    setDownloadCount(0);
    refresh();
    const off = window.zero.onDownloadsChanged(refresh);
    return () => {
      live = false;
      off();
    };
  }, [active?.id, active?.document]);
  useEffect(() => {
    const open = () => void popup("downloads",undefined,true);
    window.addEventListener("owl-downloads", open);
    return () => window.removeEventListener("owl-downloads", open);
  }, [active?.id,active?.document,settings.theme]);
  useEffect(() => {
    showQuick(false);
    setDownloadsOpen(false);
    setSite(null);
    setSiteInfo(false);
  }, [active?.id, active?.document]);
  useEffect(() => {
    let live = true;
    if (siteInfo && active)
      void window.zero
        .siteInfo({ tabId: active.id, documentId: active.document })
        .then((value) => {
          if (live) setSite(value);
        })
        .catch(() => {
          if (live) setSite(null);
        });
    return () => {
      live = false;
    };
  }, [siteInfo, active?.id, active?.document]);
  useEffect(
    () =>
      window.zero.onReviewSearch((id, doc, text) => {
        if (
          active?.id !== id ||
          active.document !== doc ||
          typeof text !== "string" ||
          text.length > 256
        )
          return;
        const target = addressTarget(text, settings);
        if (!target || target !== shellTarget(text, settings) || direct(text))
          return;
        field.current?.setCustomValidity("");
        setSuggest(false);
        setSelected(-1);
        setAddress(text.trim());
        field.current?.focus();
      }),
    [active?.id, active?.document, settings.searchEngine],
  );
  useEffect(() => {
    if (active && (!active.url || active.url === "about:blank") && document.activeElement===document.body) field.current?.focus();
  }, [active?.id, active?.url]);
  const q = address.trim().toLowerCase(),
    matches =
      active?.private || !suggest || !q
        ? []
        : [
            ...state.tabs
              .filter(
                (t) =>
                  !t.private && t.id !== active?.id && /^https?:/.test(t.url),
              )
              .map((t) => ({ title: t.title, url: t.url })),
            ...library.bookmarks,
            ...library.history,
          ]
            .filter(
              (v) =>
                v.title.toLowerCase().includes(q) ||
                v.url.toLowerCase().includes(q),
            )
            .filter((v, i, a) => a.findIndex((x) => x.url === v.url) === i)
            .slice(0, 6);
  const connectionLabel =
    active?.connection === "https"
      ? "HTTPS navigation completed under Chromium TLS validation. This is not a trust rating."
      : active?.connection === "http"
        ? "HTTP — connection is not encrypted."
        : active?.connection === "failed"
          ? "Navigation failed; no verified secure connection."
          : active?.connection === "pending"
            ? "Connection pending."
            : "No website connected.";
  function submit(
    value = selected >= 0 && matches[selected]
      ? matches[selected].url
      : address,
  ) {
    const tab =
      suggest &&
      !active?.private &&
      matches.some((m) => m.url === value) &&
      state.tabs.find(
        (t) => t.id !== active?.id && !t.private && t.url === value,
      );
    if (tab) {
      setSuggest(false);
      void run("tab switch " + tab.id);
      return;
    }
    const target = shellTarget(value, settings);
    setSuggest(false);
    setMenu(false);
    setSelected(-1);
    if (!target && value.trim()) {
      field.current?.setCustomValidity("Check this address. Nothing was sent.");
      field.current?.reportValidity();
      return;
    }
    if (target.startsWith("bowl://"))
      setAddress(active?.url === "about:blank" ? "" : active?.url || "");
    if (target) navigate(target);
    field.current?.blur();
  }
  const button = (
    label: string,
    icon: string,
    action: () => void,
    disabled = false,
    id?: string,
    pressed?: boolean,
  ) => (
    <button
      id={id}
      type="button"
      className="chrome-icon"
      aria-label={label}
      title={label}
      disabled={disabled}
      aria-pressed={pressed}
      onClick={action}
    >
      <Icon name={icon} />
    </button>
  );
  return (
    <>
      <header className="tab-strip" data-private={active?.private || undefined}>
        <img
          className="zero-symbol"
          src={settings.theme === "light" ? lightLogo : logo}
          alt="Bowl"
          width="23"
          height="23"
        />
        <nav id="tabs" ref={tabs} aria-label="Browser tabs">
          {state.tabs.map((tab) => (
            <div
              onContextMenu={(e) => {
                e.preventDefault();
                void window.zero
                  .browserMenu({
                    x: e.clientX,
                    y: e.clientY,
                    tabId: tab.id,
                    documentId: tab.document,
                  })
                  .catch(() => {});
              }}
              className={
                "tab " +
                (tab.pinned ? "pinned " : "") +
                (tab.id === state.active ? "selected" : "")
              }
              key={tab.id}
              draggable
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  void run("tab close " + tab.id);
                }
              }}
              onDragStart={(e) => {
                dragging.current = tab.id;
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                if (dragging.current !== null) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = dragging.current;
                dragging.current = null;
                if (id && id !== tab.id)
                  void run("tab reorder " + id + " " + tab.id);
              }}
              onDragEnd={() => {
                dragging.current = null;
              }}
            >
              <button
                className="tab-title"
                aria-current={tab.id === state.active ? "page" : undefined}
                onClick={() => void run("tab switch " + tab.id)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    e.preventDefault();
                    const i = state.tabs.indexOf(tab),
                      next =
                        state.tabs[
                          (i +
                            state.tabs.length +
                            (e.key === "ArrowLeft" ? -1 : 1)) %
                            state.tabs.length
                        ];
                    if (next) {
                      keyboardTab.current = next.id;
                      void run("tab switch " + next.id).catch(() => {
                        keyboardTab.current = null;
                      });
                    }
                  }
                }}
                title={tab.title}
              >
                <span className={tab.loading ? "tab-loading" : "tab-favicon"}>
                  {tab.url.startsWith("bowl://settings/") ? <img width="14" height="14" src={logo} alt="" /> : tab.favicon && !tab.private ? (
                    <img width="14" height="14" src={tab.favicon} alt="" />
                  ) : (
                    <Icon name={tab.private ? "private" : "globe"} size={14} />
                  )}
                </span>
                <span className="tab-label">
                  {tab.pinned ? "Pinned · " : ""}
                  {tab.title}
                </span>
              </button>
              {tab.id === active?.id && (tab.audible || tab.muted) && (
                <button
                  className="tab-close"
                  aria-label={tab.muted ? "Unmute tab" : "Mute tab"}
                  title={tab.muted ? "Unmute tab" : "Mute tab"}
                  onClick={() =>
                    void window.zero
                      .chromeAction("mute", {
                        tabId: tab.id,
                        documentId: tab.document,
                      })
                      .catch(() => {})
                  }
                >
                  <Icon name={tab.muted ? "mute" : "volume"} size={14} />
                </button>
              )}
              {tab.id !== active?.id && (tab.audible || tab.muted) && (
                <span title={tab.muted ? "Muted" : "Playing audio"}>
                  <Icon name={tab.muted ? "mute" : "volume"} size={14} />
                </span>
              )}
              <button
                className="tab-close"
                aria-label={"Close tab " + tab.id}
                onClick={() => void run("tab close " + tab.id)}
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          ))}
        </nav>
        {button(
          "New tab (Ctrl+T)",
          "plus",
          () => void run("tab new"),
          false,
          "new",
        )}
        <button
          type="button"
          className="chrome-icon api-status"
          data-connected={!!active?.protocolClients}
          aria-label="Automation Server settings"
          title={
            active?.protocolClients
              ? "External automation active — open Settings to revoke"
              : "Automation Server settings"
          }
          onClick={() => selectTool("settings")}
        >
          API{active?.protocolClients ? ` ${active.protocolClients}` : ""}
        </button>
        <div className="chrome-activity" aria-live="polite">
          {active?.automationSession && (
            <div className="browser-status">
              <span>
                Reviewed session · {active.automationSession.origin} ·{" "}
                {active.automationSession.remaining} actions · expires{" "}
                {new Date(
                  active.automationSession.expires,
                ).toLocaleTimeString()}{" "}
                · focus / hover / scroll
              </span>
              <button onClick={() => void run("automation revoke")}>
                Revoke
              </button>
            </div>
          )}
          {(active?.busy || active?.crashed) && (
            <div id="status" className="browser-status">
              <span>
                {active.crashed
                  ? "Renderer crashed — reload the tab"
                  : "Automation running"}
              </span>
              <button onClick={() => void run("stop")}>Stop</button>
            </div>
          )}
        </div>
      </header>
      <form
        id="nav"
        className="navigation"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {button(
          "Back",
          "back",
          () => void run("back"),
          !active?.canGoBack || active.blocked,
        )}
        {button(
          "Forward",
          "forward",
          () => void run("forward"),
          !active?.canGoForward || active.blocked,
        )}
        {active?.loading
          ? button("Stop loading", "stop", () => void run("navigation stop"))
          : button("Reload", "reload", () => void run("reload"), !active?.url)}
        {settings.showHome &&
          button("Home", "home", () => navigate(settings.homepage))}
        <div className="address-wrap">
          <button
            type="button"
            className="connection"
            ref={siteButton}
            aria-controls={siteInfo ? "site-information-panel" : undefined}
            aria-label="Site connection information"
            title={connectionLabel}
            aria-expanded={siteInfo}
            onClick={() => {
              setSiteInfo(!siteInfo);
              setSuggest(false);
            }}
          >
            <Icon
              name={active?.connection === "https" ? "lock" : "info"}
              size={16}
            />
          </button>
          <input
            id="url"
            ref={field}
            aria-label="Address and search"
            autoComplete="off"
            placeholder={promptFor(settings.searchEngine)}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={matches.length > 0}
            aria-controls={
              matches.length > 0 ? "omnibox-suggestions" : undefined
            }
            aria-activedescendant={
              selected >= 0 && matches[selected]
                ? "suggestion-" + selected
                : undefined
            }
            value={address}
            onFocus={() => {
              setMenu(false);
            }}
            onChange={(e) => {
              e.target.setCustomValidity("");
              setAddress(e.target.value);
              setSuggest(true);
              setSelected(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setSuggest(false);
                e.currentTarget.setCustomValidity("");
                setAddress(active?.url || "");
                setSelected(-1);
              }
              if (!suggest && e.key === "ArrowDown") {
                e.preventDefault();
                setSuggest(true);
                setSelected(-1);
                return;
              }
              if (
                matches.length &&
                (e.key === "ArrowDown" || e.key === "ArrowUp")
              ) {
                e.preventDefault();
                setSelected((i) =>
                  i < 0
                    ? e.key === "ArrowDown"
                      ? 0
                      : matches.length - 1
                    : (i + matches.length + (e.key === "ArrowDown" ? 1 : -1)) %
                      matches.length,
                );
              }
            }}
            onBlur={() => setSuggest(false)}
          />
          {button(
            "Toggle bookmark",
            "star",
            bookmark,
            !!active?.private || !active?.url,
          )}
        </div>
        <span className="download-toolbar">
          {button(
            "Downloads (Ctrl+J)",
            "download",
            () => void popup("downloads"),
            false,
            "downloads-button",
            downloadsOpen,
          )}
          {downloadCount > 0 && (
            <span
              className="download-count"
              aria-label={downloadCount + " active downloads"}
            >
              {downloadCount}
            </span>
          )}
        </span>
        {!active?.private &&
          pins.map((item) => (
            <button
              className="chrome-icon extension-pin"
              type="button"
              title={item.name}
              aria-label={"Review " + item.name}
              key={item.id}
              onClick={() => void popup("extensions",item.id)}
            >
              {item.name.slice(0, 1)}
            </button>
          ))}
        {button(
          "Extensions menu",
          "extension",
          () => {
            setSiteInfo(false);
            setSuggest(false);
            setDownloadsOpen(false);
            void popup("extensions");
          },
          !!active?.private || !active,
          "extension-menu",
          quick,
        )}
        {button(
          "Toggle workspace",
          "workspace",
          toggleInspector,
          false,
          "toggle-inspector",
          state.layout?.workspace !== "hidden",
        )}
        {button(
          "Toggle script output (Ctrl+`)",
          "terminal",
          toggleTerminal,
          false,
          "toggle-terminal",
          state.layout?.terminal !== "hidden",
        )}
        {button(
          "Browser menu",
          "menu",
          () => {
            setSuggest(false);
            setSiteInfo(false);
            const r = document
              .getElementById("browser-menu")
              ?.getBoundingClientRect();
            if (r) {
              setMenu(true);
              void window.zero
                .browserMenu({ x: Math.floor(r.left), y: Math.floor(r.bottom) })
                .finally(() => setMenu(false));
            }
          },
          false,
          "browser-menu",
          menu,
        )}
      </form>
      {active &&
        (active.crashed || active.connection === "failed") &&
        !active.loading && (
          <div className="load-error" role="alert">
            <strong>
              {active.crashed
                ? "Page stopped responding"
                : "Could not load this page"}
            </strong>
            <span>
              Check the address and network connection. Site protections remain
              active.
            </span>
            <button
              disabled={!active.canGoBack || active.busy}
              onClick={() => void run("back")}
            >
              Go back
            </button>
            <button
              disabled={active.busy || !active.url}
              onClick={() => void run("reload")}
            >
              Try again
            </button>
          </div>
        )}
      {settings.bookmarksBar && !active?.private && (
        <nav className="saved-bar" aria-label="Bookmarks bar">
          {library.bookmarks.length ? (
            library.bookmarks.map((b) => (
              <button title={b.url} key={b.url} onClick={() => navigate(b.url)}>
                {b.title || b.url}
              </button>
            ))
          ) : (
            <span>Bookmark this page with Ctrl+D</span>
          )}
        </nav>
      )}
      {findOpen && (
        <div className="find-bar" role="search" aria-label="Find in page">
          <input
            ref={findField}
            aria-label="Find in page"
            maxLength={256}
            placeholder="Find in page"
            value={findText}
            onChange={(e) => {
              const value = e.target.value;
              setFindText(value);
              if (!value) void find("", "new");
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                closeFind();
              }
              if (e.key === "Enter") {
                e.preventDefault();
                void find(findText, e.shiftKey ? "previous" : "next");
              }
            }}
          />
          <span role="status" aria-live="polite">
            {findResult
              ? findResult.activeMatchOrdinal + " of " + findResult.matches
              : "—"}
          </span>
          <button
            type="button"
            aria-label="Previous match"
            disabled={!findText}
            onClick={() => void find(findText, "previous")}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label="Next match"
            disabled={!findText}
            onClick={() => void find(findText, "next")}
          >
            ↓
          </button>
          <button type="button" aria-label="Close find" onClick={closeFind}>
            ×
          </button>
        </div>
      )}
      {matches.length > 0 && (
        <div
          id="omnibox-suggestions"
          role="listbox"
          className="omnibox-suggestions"
        >
          {matches.map((m, i) => (
            <button
              type="button"
              role="option"
              id={"suggestion-" + i}
              aria-selected={selected === i}
              key={m.url}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => submit(m.url)}
            >
              <Icon
                name={
                  library.bookmarks.some((b) => b.url === m.url)
                    ? "star"
                    : "globe"
                }
              />
              <span>
                {m.title}
                <small>
                  {state.tabs.some(
                    (t) => !t.private && t.url === m.url && t.id !== active?.id,
                  )
                    ? "Switch to tab"
                    : library.bookmarks.some((b) => b.url === m.url)
                      ? "Bookmark"
                      : "History"}{" "}
                  · {m.url}
                </small>
              </span>
            </button>
          ))}
        </div>
      )}
      {siteInfo && (
        <div
          className="site-information"
          id="site-information-panel"
          role="region"
          aria-label="Site information and permissions"
          ref={sitePanel}
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              closeSite();
            }
          }}
        >
          <strong>{site?.origin || "No website"}</strong>
          <span>{connectionLabel}</span>
          {site?.rootCookies !== undefined && site.rootCookies !== null && (
            <span>
              Cookies matching site root: {site.rootCookies} (values hidden)
            </span>
          )}
          <span role="status">
            Notifications: {site?.notification || "Unavailable"}
            {site?.expires
              ? " · expires " + new Date(site.expires).toLocaleTimeString()
              : ""}
          </span>
          <span>
            Camera: blocked · Microphone: blocked · Geolocation: blocked
          </span>
          <span>Other website permissions remain blocked.</span>
          {active && site?.origin && (
            <button
              onClick={() =>
                void window.zero
                  .siteReset({ tabId: active.id, documentId: active.document })
                  .then(setSite)
                  .catch(() => setSite(null))
              }
            >
              Reset site permissions
            </button>
          )}
          {active && site?.origin && (
            <button
              onClick={() =>
                void window.zero
                  .siteClear({ tabId: active.id, documentId: active.document })
                  .then((ok) => {
                    if (ok) setSiteInfo(false);
                  })
                  .catch(() => setSite(null))
              }
            >
              Clear site storage…
            </button>
          )}
          <button
            onClick={() => {
              closeSite();
              navigate("bowl://settings/privacy");
            }}
          >
            Privacy settings
          </button>
          <button onClick={closeSite}>Close</button>
        </div>
      )}
    </>
  );
}
