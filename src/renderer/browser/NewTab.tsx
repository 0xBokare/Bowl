import { useState } from "react";
import type { Settings } from "../../shared/contracts";
import {
  shellTarget,
  direct,
  promptFor,
  providers,
} from "../../shared/navigation.mjs";
import { Icon } from "../components/Icon";
import logo from "../assets/icon.svg";
import lightLogo from "../assets/icon-light.svg";
type Props = {
  settings: Settings;
  privateTab: boolean;
  navigate: (url: string) => void;
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  openTool: (tool: "project" | "workflows" | "datasets") => void;
  customize: () => void;
};
export function NewTab({
  settings,
  privateTab,
  navigate,
  update,
  openTool,
  customize,
}: Props) {
  const [query, type] = useState(""),
    [error, warn] = useState(""),
    [edit, setEdit] = useState<number | null>(null);
  const links = settings.shortcuts,
    selected = edit === null ? undefined : links[edit];
  return (
    <div className="viewport-placeholder phase8-new-tab home-page">
      <div className="home-content">
        <div className="home-brand">
          <img
            src={settings.theme === "light" ? lightLogo : logo}
            width="74"
            height="74"
            alt=""
          />
          <h1>{privateTab ? "Private browsing" : "Bowl"}</h1>
        </div>
        {!privateTab && <p className="home-tagline">Browse. Script. Automate. Investigate.</p>}
        {privateTab && (
          <p>
            History stays out of your normal profile. Websites and your network
            can still see requests. Downloads remain on this device.
          </p>
        )}
        <form
          className="home-search"
          onSubmit={(e) => {
            e.preventDefault();
            const target = shellTarget(query, settings);
            if (target) {
              type("");
              warn("");
              navigate(target);
            } else if (query.trim())
              warn("Check this address. Nothing was sent.");
          }}
        >
          <Icon name="search" />
          <input
            aria-label="Search from new tab"
            autoComplete="off"
            spellCheck={false}
            maxLength={2048}
            placeholder={promptFor(settings.searchEngine)}
            value={query}
            onChange={(e) => {
              type(e.target.value);
              warn("");
            }}
          />
          <button
            type="submit"
            aria-label={"Search with " + providers[settings.searchEngine].name}
          >
            <Icon name="forward" />
          </button>
        </form>
        {error && <p role="alert">{error}</p>}
        {!privateTab && (
          <nav className="home-tools" aria-label="Open workspace tools">
            <button onClick={() => openTool("project")}><Icon name="folder" size={16} />Project</button>
            <button onClick={() => openTool("workflows")}><Icon name="workflow" size={16} />Workflows</button>
            <button onClick={() => openTool("datasets")}><Icon name="data" size={16} />Datasets</button>
            {settings.showShortcuts && links.length === 0 && (
              <button onClick={() => setEdit(0)}><Icon name="plus" size={16} />Add shortcut</button>
            )}
          </nav>
        )}
        {!privateTab && settings.showShortcuts && links.length > 0 && (
          <div className="quick-links">
            {links.map((item, i) => (
              <div className="quick-tile" key={i}>
                <button title={item.url} onClick={() => navigate(item.url)}>
                  <span>{item.name[0]?.toUpperCase()}</span>
                  {item.name}
                </button>
                <button
                  className="edit-link"
                  aria-label={"Edit " + item.name}
                  onClick={() => setEdit(i)}
                >
                  •••
                </button>
              </div>
            ))}
            {links.length < 8 && (
              <div className="quick-tile">
                <button onClick={() => setEdit(links.length)}>
                  <span>+</span>Add shortcut
                </button>
              </div>
            )}
          </div>
        )}
        {edit !== null && !privateTab && (
          <dialog
            ref={(el) => {
              if (el && !el.open) el.showModal();
            }}
            onCancel={() => setEdit(null)}
            aria-label="Shortcut"
          >
            <form
              className="link-form"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  name = String(f.get("name")).trim(),
                  url = direct(String(f.get("url")));
                if (!name || !url) {
                  const input = e.currentTarget.elements.namedItem(
                    !name ? "name" : "url",
                  ) as HTMLInputElement;
                  input.setCustomValidity(
                    "Use a name and a valid HTTP or HTTPS address without credentials",
                  );
                  input.reportValidity();
                  return;
                }
                const next = links.slice();
                next[edit] = { name, url };
                update("shortcuts", next);
                setEdit(null);
              }}
            >
              <h2>{selected ? "Edit shortcut" : "Add shortcut"}</h2>
              <label>
                Name
                <input
                  name="name"
                  defaultValue={selected?.name}
                  required
                  maxLength={36}
                  onInput={(e) => e.currentTarget.setCustomValidity("")}
                />
              </label>
              <label>
                URL
                <input
                  name="url"
                  defaultValue={selected?.url}
                  required
                  maxLength={2048}
                  onInput={(e) => e.currentTarget.setCustomValidity("")}
                />
              </label>
              <div>
                {selected && (
                  <button
                    type="button"
                    onClick={() => {
                      update(
                        "shortcuts",
                        links.filter((_, i) => i !== edit),
                      );
                      setEdit(null);
                    }}
                  >
                    Remove
                  </button>
                )}
                <button type="button" onClick={() => setEdit(null)}>
                  Cancel
                </button>
                <button className="primary">Save</button>
              </div>
            </form>
          </dialog>
        )}
      </div>
      {!privateTab && (
        <footer>
          <button onClick={customize}><Icon name="sliders" size={16} />Customize Bowl</button>
        </footer>
      )}
    </div>
  );
}
