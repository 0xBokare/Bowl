import { useState, useEffect } from "react";
import type { Library } from "../../shared/contracts";
export function LibraryPanel({
  initial,
  change,
  library,
  privateTab,
  navigate,
  clear,
  clearBookmarks,
  clearCache,
  busy,
}: {
  initial: "history" | "bookmarks";
  change: (
    action: import("../../shared/contracts").LibraryAction,
  ) => Promise<void>;
  library: Library;
  privateTab: boolean;
  navigate: (url: string) => void;
  clear: () => void;
  clearBookmarks: () => void;
  clearCache: () => void;
  busy: boolean;
}) {
  const [kind, show] = useState(initial),
    [query, search] = useState(""),
    [chosen, select] = useState<string[]>([]),
    [limit, more] = useState(50),
    [edit, setEdit] = useState(""),
    [deleting, review] = useState(false);
  useEffect(() => {
    show(initial);
  }, [initial]);
  useEffect(() => {
    more(50);
    select([]);
    setEdit("");
    review(false);
    setConfirm(null);
  }, [kind, query]);
  const [confirm, setConfirm] = useState<
    "history" | "bookmarks" | "cache" | null
  >(null);
  if (privateTab)
    return (
      <section className="settings-workspace">
        <h1>Private session</h1>
        <p>
          This tab is excluded from persistent history. Persistent data deletion
          is unavailable here.
        </p>
      </section>
    );
  const action = (
    category: "history" | "bookmarks" | "cache",
    fn: () => void,
  ) => (
    <div className="workflow-actions">
      {confirm === category ? (
        <>
          <button
            disabled={busy}
            onClick={() => {
              setConfirm(null);
              fn();
            }}
          >
            Confirm clear {category}
          </button>
          <button onClick={() => setConfirm(null)}>Cancel</button>
        </>
      ) : (
        <button disabled={busy} onClick={() => setConfirm(category)}>
          Clear {category}
        </button>
      )}
    </div>
  );
  const rows = library[kind].filter((x) =>
    [x.url, x.title, x.folder].some((v) =>
      v?.toLowerCase().includes(query.toLowerCase()),
    ),
  );
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  const today = day.getTime();
  day.setDate(day.getDate() - 1);
  const group = (v: (typeof rows)[number]) =>
    kind === "bookmarks"
      ? v.folder || "Other bookmarks"
      : v.visitedAt >= today
        ? "Today"
        : v.visitedAt >= day.getTime()
          ? "Yesterday"
          : "Older";
  if (kind === "bookmarks")
    rows.sort((a, b) => group(a).localeCompare(group(b)));
  const selected = rows.filter((x) => chosen.includes(x.url)).map((x) => x.url);
  return (
    <section className="settings-workspace collection">
      <header>
        <h1>{kind === "history" ? "History" : "Bookmarks"}</h1>
        <input
          type="search"
          placeholder={"Search " + kind}
          aria-label={"Search " + kind}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </header>
      <div className="workflow-actions">
        {(["history", "bookmarks"] as const).map((k) => (
          <button key={k} aria-pressed={k === kind} onClick={() => show(k)}>
            {k === "history" ? "History" : "Bookmarks"} · {library[k].length}
          </button>
        ))}
        {kind === "history"
          ? action("history", clear)
          : action("bookmarks", clearBookmarks)}
        {selected.length > 0 &&
          (deleting ? (
            <>
              <button
                disabled={busy}
                onClick={() => {
                  void change({ action: "delete", kind, urls: selected });
                  select([]);
                  review(false);
                }}
              >
                Confirm delete {selected.length}
              </button>
              <button onClick={() => review(false)}>Cancel</button>
            </>
          ) : (
            <button onClick={() => review(true)}>
              Delete selected ({selected.length})
            </button>
          ))}
      </div>
      <p className="muted">Saved addresses omit query strings and fragments.</p>
      {!rows.length && (
        <p>
          {query
            ? "No matches."
            : kind === "history"
              ? "No browsing history yet."
              : "Use the address-bar star to save a page."}
        </p>
      )}
      {rows.slice(0, limit).map((x, i) => (
        <div key={x.url}>
          {(!i || group(rows[i - 1]) !== group(x)) && <h2>{group(x)}</h2>}
          <div className="collection-item">
            <input
              type="checkbox"
              aria-label={"Select " + x.title}
              checked={chosen.includes(x.url)}
              onChange={(e) => {
                review(false);
                select(
                  e.target.checked
                    ? [...chosen, x.url]
                    : chosen.filter((u) => u !== x.url),
                );
              }}
            />
            <button className="library-row" onClick={() => navigate(x.url)}>
              <strong>{x.title}</strong>
              <span>{x.url}</span>
            </button>
            {kind === "history" ? (
              <time>{new Date(x.visitedAt).toLocaleTimeString()}</time>
            ) : (
              <button onClick={() => setEdit(x.url)}>Edit</button>
            )}
          </div>
          {edit === x.url && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                void change({
                  action: "edit",
                  url: x.url,
                  title: String(data.get("title")),
                  folder: String(data.get("folder")),
                });
                setEdit("");
              }}
            >
              <label>
                Name
                <input
                  name="title"
                  required
                  maxLength={200}
                  defaultValue={x.title}
                />
              </label>
              <label>
                Folder
                <input name="folder" maxLength={48} defaultValue={x.folder} />
              </label>
              <button>Save</button>
              <button type="button" onClick={() => setEdit("")}>
                Cancel
              </button>
            </form>
          )}
        </div>
      ))}
      {rows.length > limit && (
        <button onClick={() => more(limit + 50)}>Show more</button>
      )}
      {kind === "history" && (
        <div className="settings-group">
          <h2>HTTP cache</h2>
          <p>
            Clearing cached files preserves cookies, site storage, history and
            bookmarks.
          </p>
          {action("cache", clearCache)}
        </div>
      )}
    </section>
  );
}
