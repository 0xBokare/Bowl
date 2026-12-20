"use strict";
const { randomUUID } = require("node:crypto");
const { CommandError } = require("../commands.cjs");
const network = require("../network/capture.cjs");
const { origin } = require("../security/analysis.cjs");
const records = new WeakMap();
function classify(level, message) {
  const text = typeof message === "string" ? message.slice(0, 256) : "";
  if (/Content Security Policy|content-security-policy/i.test(text))
    return "Policy warning";
  if (/deprecat/i.test(text)) return "Deprecation warning";
  if (/Failed to load resource/i.test(text)) return "Resource loading failure";
  if (/uncaught/i.test(text)) return "Uncaught exception";
  if (/render|layout|paint/i.test(text)) return "Rendering diagnostic";
  return level === "error" ? "Page error" : "Page warning";
}
function stop(t) {
  const s = records.get(t);
  if (!s) return;
  if (s.onMessage) t.contents.removeListener("console-message", s.onMessage);
  s.onMessage = null;
  clearTimeout(s.timeout);
  s.timeout = null;
}
function reset(t) {
  clearInterval(records.get(t)?.interval);
  stop(t);
  records.delete(t);
}
function session(t) {
  network.check(t);
  const site = origin(t);
  if (t.frameSelection)
    throw new CommandError(
      "DENIED",
      "Reset the selected frame before inspection",
    );
  let s = records.get(t);
  if (!s || s.doc !== t.refs.document || s.origin !== site) {
    reset(t);
    s = {
      id: randomUUID(),
      doc: t.refs.document,
      origin: site,
      started: Date.now(),
      events: [],
      discarded: 0,
      samples: [],
      sections: Object.create(null),
    };
    records.set(t, s);
  }
  return s;
}
function record(
  s,
  source,
  level,
  summary,
  operation = null,
  durationMs = null,
) {
  const tail = s.events.at(-1),
    now = Date.now();
  if (
    tail &&
    tail.source === source &&
    tail.level === level &&
    tail.summary === summary &&
    tail.operation === operation &&
    now - tail.time < 1000
  ) {
    tail.count = Math.min(tail.count + 1, 1e6);
    tail.time = now;
    return;
  }
  s.events.push({
    time: now,
    source,
    level,
    summary,
    count: 1,
    operation,
    durationMs,
  });
  if (s.events.length > 200) {
    s.events.shift();
    s.discarded++;
  }
}
function start(t, active) {
  const s = session(t);
  if (!s.onMessage) {
    s.onMessage = (event, legacy, raw) => {
      if (!active(t) || t.refs.document !== s.doc || t.private || t.retiring) {
        reset(t);
        return;
      }
      const details = legacy && typeof legacy === "object" ? legacy : event;
      const n = details?.level ?? legacy;
      if (!["warning", "error", 2, 3].includes(n)) return;
      const level = n === 3 || n === "error" ? "error" : "warning";
      record(s, "console", level, classify(level, details?.message ?? raw));
    };
    t.contents.on("console-message", s.onMessage);
    s.timeout = setTimeout(() => stop(t), 300000);
    s.timeout.unref?.();
    record(s, "browser", "info", "Document observation started");
  }
  return status(s);
}
function note(t, result) {
  const s = records.get(t);
  if (t.private || result.documentId !== t.refs.document) return;
  if (
    result.ok &&
    result.command === "security cookies" &&
    Array.isArray(result.data?.rows)
  ) {
    const { rows, truncated } = result.data;
    const attributes = rows
      .slice(0, 100)
      .map(
        ({ secure, httpOnly, sameSite, session, expires, hostOnly, path }) => ({
          secure,
          httpOnly,
          sameSite,
          session,
          expires,
          hostOnly,
          rootPath: path === "/",
        }),
      );
    if (
      !t.frameSelection &&
      !t.retiring &&
      !t.contents.isDestroyed() &&
      !t.contents.isCrashed()
    )
      session(t).cookieProjection = {
        attributes,
        truncated,
        observed: attributes.length,
        session: attributes.filter((x) => x.session).length,
        persistent: attributes.filter((x) => !x.session).length,
        secure: attributes.filter((x) => x.secure).length,
        httpOnly: attributes.filter((x) => x.httpOnly).length,
      };
  }
  if (!s?.onMessage || s.doc !== result.documentId) return;
  const family = result.command?.split(" ")[0];
  if (
    ![
      "network",
      "security",
      "workflow",
      "extension",
      "dom",
      "accessibility",
      "privacy",
      "storage",
      "permissions",
      "report",
    ].includes(family)
  )
    return;
  if (/ (?:list|status|info|logs|overview)$/.test(result.command)) return;
  record(
    s,
    family,
    result.ok ? "info" : "error",
    result.ok ? "Operation completed" : "Operation failed",
    result.operationId,
    result.durationMs,
  );
}
function status(s) {
  return {
    observing: !!s.onMessage,
    sampling: !!s.interval,
    retainedSamples: s.samples.length,
    retained: s.events.length,
    discarded: s.discarded,
    limit: 200,
    started: s.started,
    origin: s.origin,
    scope: s.id,
  };
}
function sample(t, s, { app, win, tabs, jobs, terminalCount, clientCount }) {
  const metrics = app.getAppMetrics(),
    mem = process.memoryUsage();
  const byPid = (id) => metrics.find((x) => x.pid === id);
  const metric = (r) => ({
    workingSetKiB: r?.memory?.workingSetSize ?? null,
    cpuPercent: r?.cpu?.percentCPUUsage ?? null,
  });
  const row = {
    time: Date.now(),
    mainRSSBytes: mem.rss,
    mainHeapBytes: mem.heapUsed,
    main: metric(byPid(process.pid)),
    shell: metric(byPid(win.webContents.getOSProcessId())),
    guest: metric(byPid(t.contents.getOSProcessId())),
    gpu: metric(metrics.find((x) => x.type === "GPU")),
    processes: metrics.length,
    normalTabs: [...tabs.values()].filter((x) => !x.private).length,
    activeJob: jobs.has(t.id),
    extensionActive: jobs.get(t.id)?.name?.startsWith("extension ") ?? false,
    workflowActive: jobs.get(t.id)?.name?.startsWith("workflow ") ?? false,
    automationClients: clientCount?.() ?? null,
    terminalSessions: terminalCount?.() ?? null,
    consoleObservers: Number(!!s.onMessage),
    capture: t.network.mode,
  };
  s.samples.push(row);
  if (s.samples.length > 60) s.samples.shift();
  if (s.onMessage) record(s, "performance", "info", "Process sample");
  return row;
}
module.exports = {
  reset,
  start,
  stop,
  session,
  status,
  record,
  sample,
  note,
  classify,
};
