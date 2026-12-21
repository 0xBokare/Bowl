import { useEffect, useRef, useState } from "react";
import { resultSchema } from "../../shared/contracts";
import "./diagnostics.css";

const views = [
  "Console",
  "Performance",
  "Application",
  "Security",
  "Certificate",
  "Cookies",
  "Privacy",
  "Accessibility",
  "Timeline",
  "Reports",
];
const sections = [
  "network",
  "performance",
  "security",
  "application",
  "privacy",
  "accessibility",
  "timeline",
  "operations",
];
const labels = (k: string) =>
  k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (v) => v.toUpperCase());
const show = (x: unknown) =>
  x == null
    ? "Unavailable"
    : typeof x === "boolean"
      ? x
        ? "Yes"
        : "No"
      : String(x);
function Metrics({ data }: { data: any }) {
  return (
    <dl>
      {Object.entries(data ?? {})
        .filter(([, v]) => v === null || typeof v !== "object")
        .map(([k, v]) => (
          <div key={k}>
            <dt>{labels(k)}</dt>
            <dd>{show(v)}</dd>
          </div>
        ))}
    </dl>
  );
}
function Plot({
  rows,
  field,
  title,
}: {
  rows: any[];
  field: (x: any) => number;
  title: string;
}) {
  const values = rows.map(field).filter(Number.isFinite);
  if (!values.length) return null;
  const peak = Math.max(...values, 1);
  return (
    <figure>
      <figcaption>
        {title} · latest {values.at(-1)?.toFixed(2)} · peak{" "}
        {Math.max(...values).toFixed(2)}
      </figcaption>
      <svg
        role="img"
        aria-label={
          title +
          " in sample order " +
          values.map((n) => n.toFixed(1)).join(", ")
        }
        viewBox="0 0 300 44"
      >
        {values.map((v, i) => (
          <rect
            key={i}
            fill="currentColor"
            x={i * 5}
            width="4"
            y={44 - (43 * v) / peak}
            height={(43 * v) / peak}
          />
        ))}
      </svg>
    </figure>
  );
}
export function Diagnostics({
  tabId,
  documentId,
  privateTab,
  open,
  main,
}: {
  tabId: number;
  documentId: string;
  privateTab: boolean;
  open: (tool: "network" | "browser" | "security") => void;
  main: boolean;
}) {
  const [view, choose] = useState("Console"),
    [state, set] = useState<any>(null),
    [events, log] = useState<any[]>([]),
    [samples, history] = useState<any[]>([]),
    [notice, say] = useState(
      "Refresh this document for measurements. No capture starts automatically.",
    ),
    [busy, lock] = useState(false),
    [live, watch] = useState(false),
    [monitor, sample] = useState(false),
    [delay, pace] = useState(5),
    [query, search] = useState(""),
    [level, filter] = useState(""),
    [category, select] = useState(""),
    [minutes, range] = useState(0),
    [preview, review] = useState<any>(null),
    [include, check] = useState(sections),
    [format, formatAs] = useState("json"),
    [offset, page] = useState(0);
  const alive = useRef(false),
    lease = useRef(""),
    pending = useRef(false);
  const ctx = { tabId, documentId };
  async function command(line: string) {
    const r = resultSchema.parse(await window.zero.command(line, ctx));
    if (!r.ok || r.tabId !== tabId || r.documentId !== documentId)
      throw Error(r.message || "Document changed");
    return r.data as any;
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (lease.current)
        void command("diagnostics stop " + lease.current).catch(() => {});
    };
  }, []);
  async function run(line: string) {
    if (pending.current || privateTab) return;
    pending.current = true;
    lock(true);
    try {
      const r = await command(line);
      if (!alive.current) {
        if (line === "diagnostics start")
          void command("diagnostics stop " + r.scope).catch(() => {});
        return;
      }
      if (line === "diagnostics refresh") {
        set(r.sections);
        log([...r.events].reverse());
        page(0);
        history(r.samples);
        review(null);
        say(r.origin + " · " + r.discarded + " events evicted");
      }
      if (line === "diagnostics start") {
        lease.current = r.scope;
        watch(true);
        say(
          "Observing warnings and errors for up to five minutes. Reload ends this session.",
        );
      }
      if (line === "diagnostics stop") {
        lease.current = "";
        watch(false);
        say("Console observation stopped");
      }
      if (line.startsWith("diagnostics timeline")) {
        log(r.events);
        if (!r.observing) watch(false);
        say(r.total + " retained · " + r.discarded + " evicted");
      }
      if (line === "console clear") {
        log([]);
        page(0);
        review(null);
        say("Events cleared");
      }
      if (line === "performance overview") {
        history(r.history);
        say("Latest 60 process samples · working sets can share memory");
      }
      if (line === "performance reset") {
        history([]);
        review(null);
        say("Process samples cleared");
      }
      if (line.startsWith("report preview")) {
        review(r);
        say("Frozen preview · export within 60 seconds");
      }
      if (line.startsWith("report export")) {
        review(null);
        say("Saved " + r.bytes + " bytes");
      }
    } catch (e) {
      say(
        e instanceof Error ? e.message : "Refresh the document and try again",
      );
      sample(false);
      watch(false);
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  useEffect(() => {
    if (privateTab) return;
    const performance = view === "Performance" && monitor,
      consoleView = ["Console", "Timeline"].includes(view) && live;
    if (!performance && !consoleView) return;
    const timer = setInterval(
      () => {
        if (!document.hidden)
          void run(
            performance
              ? "performance overview"
              : "diagnostics timeline " + offset,
          );
      },
      performance ? delay * 1000 : 2000,
    );
    return () => clearInterval(timer);
  }, [view, monitor, live, delay, offset, privateTab]);
  if (privateTab)
    return (
      <section className="settings-workspace">
        <p>Diagnostics unavailable in private tabs.</p>
      </section>
    );
  const shown = events.filter(
    (e) =>
      (view !== "Console" || e.source === "console") &&
      (!category || category === e.source) &&
      (!minutes || Date.now() - e.time <= minutes * 60000) &&
      (!level || e.level === level) &&
      JSON.stringify(e).toLowerCase().includes(query.toLowerCase()),
  );
  const copy = (v: any) =>
    window.zero
      .copy(JSON.stringify(v, null, 2))
      .catch(() => say("Copy unavailable"));
  const latest = samples.at(-1);
  return (
    <section
      className="settings-workspace diagnostics"
      aria-label="Developer diagnostics"
    >
      <div className="workflow-actions">
        <button onClick={() => open("browser")}>Elements</button>
        <button onClick={() => open("network")}>Network</button>
        {views.map((x) => (
          <button
            key={x}
            aria-pressed={x === view}
            onClick={() => {
              choose(x);
              sample(false);
              search("");
              select("");
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="workflow-actions">
        <button
          className="primary"
          disabled={busy}
          onClick={() => run("diagnostics refresh")}
        >
          Refresh document
        </button>
        <span role="status">{busy ? "Measuring…" : notice}</span>
      </div>
      <div className="settings-group" data-diagnostic={view}>
        <h2>{view}</h2>
        {["Console", "Timeline"].includes(view) ? (
          <>
            <p>
              Page warnings are classified without messages or stack text. No
              JavaScript input. Closing this panel stops its listener.
            </p>
            <div className="workflow-actions">
              <button disabled={busy} onClick={() => run("diagnostics start")}>
                Observe
              </button>
              <button onClick={() => watch(!live)}>
                {live ? "Pause display" : "Resume display"}
              </button>
              <button onClick={() => run("diagnostics stop")}>Stop</button>
              <button onClick={() => run("console clear")}>Clear</button>
              <input
                aria-label="Search events"
                placeholder="Search events"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <select
                aria-label="Severity"
                value={level}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">All levels</option>
                {["info", "warning", "error"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select
                aria-label="Event category"
                value={category}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">All categories</option>
                {[...new Set(events.map((x) => x.source))].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select
                aria-label="Event time range"
                value={minutes}
                onChange={(e) => range(+e.target.value)}
              >
                <option value="0">All retained</option>
                <option value="1">Last minute</option>
                <option value="5">Last five minutes</option>
              </select>
              {[-50, 50].map((move) => (
                <button
                  key={move}
                  disabled={offset + move < 0 || offset + move > 150 || busy}
                  onClick={() => {
                    page(offset + move);
                    run("diagnostics timeline " + (offset + move));
                  }}
                >
                  {move < 0 ? "Newer" : "Older"}
                </button>
              ))}
            </div>
            {!shown.length && (
              <p>
                No matching observations. Start before interacting with the
                fixture.
              </p>
            )}
            {shown.map((x, i) => (
              <details key={x.time + "-" + i}>
                <summary>
                  {new Date(x.time).toLocaleTimeString()} · {x.level} ·{" "}
                  {x.source} · {x.summary} ×{x.count}
                </summary>
                <Metrics data={x} />
                <button onClick={() => copy(x)}>Copy event</button>
              </details>
            ))}
          </>
        ) : view === "Reports" ? (
          <>
            <p>
              Refresh first. Check origins and measurements before sharing. CSV
              includes tabular fields only. PDF uses plain ASCII text.
            </p>
            <div className="workflow-actions">
              {sections.map((k) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={include.includes(k)}
                    onChange={() => {
                      review(null);
                      check(
                        include.includes(k)
                          ? include.filter((x) => k !== x)
                          : include.concat(k),
                      );
                    }}
                  />
                  {labels(k)}
                </label>
              ))}
            </div>
            <div className="workflow-actions">
              <button
                disabled={!include.length || busy}
                onClick={() => run("report preview " + include.join(","))}
              >
                Preview report
              </button>
              <select
                aria-label="Report format"
                value={format}
                onChange={(e) => formatAs(e.target.value)}
              >
                {["json", "html", "csv", "pdf"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <button
                disabled={!preview || busy}
                onClick={() =>
                  run("report export " + preview.id + " " + format)
                }
              >
                Export reviewed report…
              </button>
            </div>
            {preview && (
              <pre className="security-json">
                {JSON.stringify(preview.report, null, 2)}
              </pre>
            )}
          </>
        ) : view === "Performance" ? (
          <>
            <div className="workflow-actions">
              <select
                aria-label="Sampling interval"
                value={delay}
                onChange={(e) => pace(Number(e.target.value))}
              >
                {[2, 5, 10].map((n) => (
                  <option value={n} key={n}>
                    {n} seconds
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  sample(true);
                  run("performance overview");
                }}
              >
                Start sampling
              </button>
              <button onClick={() => sample(false)}>Pause</button>
              <button
                onClick={() => {
                  sample(false);
                  run("performance stop");
                }}
              >
                Stop
              </button>
              <button onClick={() => run("performance reset")}>Reset</button>
            </div>
            <p>
              {monitor ? "Sampling" : "Paused"} · {samples.length}/60 · RSS and
              heap overlap. CPU is process-wide.
            </p>
            <Plot
              rows={samples}
              field={(x) => x.mainRSSBytes / 1048576}
              title="Main RSS MiB"
            />
            <Plot
              rows={samples}
              field={(x) =>
                x.shell.workingSetKiB == null
                  ? NaN
                  : x.shell.workingSetKiB / 1024
              }
              title="Shell working set MiB"
            />
            <Plot
              rows={samples}
              field={(x) => x.main.cpuPercent ?? NaN}
              title="Main CPU %"
            />
            {latest && (
              <>
                <Metrics data={latest} />
                {["main", "shell", "guest", "gpu"].map((k) => (
                  <div key={k}>
                    <strong>{labels(k)}</strong>
                    <Metrics data={latest[k]} />
                  </div>
                ))}
              </>
            )}
            <h3>Navigation · local observation</h3>
            <p>
              Paint and layout shifts are provisional. Long tasks cover the
              retained browser buffer. Missing entries mean unavailable.
            </p>
            <Metrics data={state?.performance} />
            <Metrics data={state?.network} />
            <Metrics data={state?.network.types} />
          </>
        ) : !state ? (
          <p>
            Refresh the active HTTP or HTTPS document. Start Network before
            navigation for response evidence.
          </p>
        ) : view === "Security" ? (
          <>
            <button onClick={() => open("security")}>
              Open security findings
            </button>
            <Metrics data={state.security.connection} />
            <p>
              Report-only CSP · {show(state.security.policies.cspReportOnly)}.
              Policy presence does not establish protection.
            </p>
            {state.security.policies.findings.map((f: any) => (
              <details key={f.id}>
                <summary>
                  {f.title} · {f.verification}
                </summary>
                <Metrics data={f} />
              </details>
            ))}
          </>
        ) : view === "Certificate" ? (
          <>
            <Metrics data={state.security.connection} />
            <p>
              From the captured document response. Exact subject matching does
              not evaluate SANs or trust. No certificate probe or trust
              override.
            </p>
            <button onClick={() => copy(state.security.connection)}>
              Copy connection metadata
            </button>
          </>
        ) : view === "Cookies" ? (
          <>
            <button onClick={() => open("security")}>
              Open Security for cookie metadata
            </button>
            <Metrics data={state.application.cookies} />
            <p>
              Host and path flags only. HttpOnly limits script reads. Secure
              restricts transport. SameSite depends on request context.
            </p>
            <input
              placeholder="Filter attributes"
              aria-label="Filter cookies"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {state.application.cookies.attributes.map(
              (c: any, i: number) =>
                JSON.stringify(c)
                  .toLowerCase()
                  .includes(query.toLowerCase()) && (
                  <details key={i}>
                    <summary>
                      Cookie {i + 1} · {c.sameSite} ·{" "}
                      {c.session ? "session" : "persistent"}
                    </summary>
                    <Metrics data={c} />
                  </details>
                ),
            )}
          </>
        ) : view === "Application" ? (
          <>
            <Metrics data={state.application} />
            <p>
              Origin estimates may be rounded or unavailable. Keys and stored
              values are excluded.
            </p>
          </>
        ) : view === "Accessibility" ? (
          <>
            <Metrics data={state.accessibility} />
            <p>
              Heuristic checks only. Use Elements to inspect computed names,
              highlight a node and test keyboard behavior manually. Repair
              missing label or description targets, then check focus order.
              Custom buttons need keyboard activation.
            </p>
            <button onClick={() => open("browser")}>Open Inspector</button>
          </>
        ) : (
          <>
            <p>
              Chromium site metadata is initiator-relative. Cross-site traffic
              alone says nothing about tracking.
            </p>
            <Metrics data={state.privacy.sites} />
            <Metrics data={state.privacy.permissions} />
            <Metrics data={state.application.cookies} />
            <Metrics data={state.application} />
            {main && (
              <button
                onClick={() =>
                  window.zero
                    .siteReset(ctx)
                    .then(() => {
                      set(null);
                      review(null);
                      say("Notification decision reset. Refresh to inspect.");
                    })
                    .catch(() => say("Use focused main browser settings"))
                }
              >
                Reset notification decision
              </button>
            )}
            <h3>Observed external origins</h3>
            {state.privacy.externalOrigins.map((x: string) => (
              <div key={x}>{x}</div>
            ))}
            <Metrics data={state.network.types} />
          </>
        )}
      </div>
    </section>
  );
}
