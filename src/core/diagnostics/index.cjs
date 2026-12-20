"use strict";
const log = require("./session.cjs");
const { page, networkView } = require("./page.cjs");
const report = require("./report.cjs");
const { guard, CommandError } = require("../commands.cjs");

function invalid(message) {
  throw new CommandError("INVALID_ARGUMENTS", message);
}
function permissionSummary(t, permissions) {
  const { notification, expires } = permissions.info(t);
  return {
    notifications: notification,
    expires,
    scope: "Current document only",
    camera: "Disabled by policy",
    microphone: "Disabled by policy",
    geolocation: "Disabled by policy",
    clipboard: "No persistent website grant",
    popups: "Browser-controlled",
    downloads: "Separate browser review",
  };
}
async function execute(t, action, args, signal, host) {
  const { active } = host;
  if (!active(t)) throw new CommandError("DENIED", "Use the active tab");
  const s = log.session(t);
  function valid() {
    guard(signal);
    if (!active(t) || s !== log.session(t))
      throw new CommandError("STALE", "Document changed");
  }
  switch (action) {
    case "diagnostics start":
      return log.start(t, active);
    case "diagnostics stop":
      if (!args.length || args[0] === s.id) log.stop(t);
      return log.status(s);
    case "diagnostics status":
      return log.status(s);
    case "console clear":
      s.events = [];
      s.review = null;
      s.discarded = 0;
      return log.status(s);
    case "console warnings":
    case "console errors":
    case "diagnostics timeline": {
      const offset = args[0] ?? "0";
      if (!/^(0|[1-9]\d?)$|^1\d\d$/.test(offset)) invalid("Use offset 0–199");
      const level =
        action === "console warnings"
          ? "warning"
          : action === "console errors"
            ? "error"
            : null;
      const list = s.events.filter((e) => !level || e.level === level);
      return {
        ...log.status(s),
        total: list.length,
        events: structuredClone(
          list
            .slice()
            .reverse()
            .slice(+offset, +offset + 50),
        ),
      };
    }
    case "memory status":
    case "memory summary":
    case "performance overview":
      return {
        latest: log.sample(t, s, host),
        history: structuredClone(s.samples),
      };
    case "performance reset":
      clearInterval(s.interval);
      s.interval = null;
      s.samples = [];
      s.review = null;
      return { samples: 0 };
    case "performance stop":
      clearInterval(s.interval);
      s.interval = null;
      return { sampling: false };
    case "performance start": {
      const seconds = args[0] ?? "5";
      if (!["2", "5", "10"].includes(seconds))
        invalid("Choose 2, 5 or 10 seconds");
      clearInterval(s.interval);
      let left = 59;
      const latest = log.sample(t, s, host);
      s.interval = setInterval(
        () => {
          try {
            if (!active(t) || log.session(t) !== s) throw Error();
            log.sample(t, s, host);
            if (--left === 0) {
              clearInterval(s.interval);
              s.interval = null;
            }
          } catch {
            clearInterval(s.interval);
            s.interval = null;
          }
        },
        Number(seconds) * 1000,
      );
      s.interval.unref?.();
      return { latest, seconds: Number(seconds), limit: 60 };
    }
    case "permissions list":
    case "privacy permissions":
      return permissionSummary(t, host.permissions);
    case "report preview":
      return report.preview(s, args[0]);
    case "report export":
      return report.save(t, args, signal, host);
  }
  const all = action === "diagnostics refresh";
  const at = new Date().toISOString();
  const updates = {};
  if (
    all ||
    [
      "network waterfall",
      "privacy resources",
      "privacy overview",
      "performance resources",
      "security certificate",
    ].includes(action)
  ) {
    const n = await networkView(t, signal);
    valid();
    if (action === "network waterfall") return n.waterfall;
    if (action === "security certificate") return n.connection;
    if (action === "performance resources") return n.resources;
    if (!all) return n.privacy;
    updates.network = { at, ...n.resources, waterfall: n.waterfall };
    updates.privacy = {
      at,
      ...n.privacy,
      permissions: permissionSummary(t, host.permissions),
    };
    updates.security = { at, connection: n.connection, policies: n.policies };
  }
  if (
    all ||
    [
      "storage summary",
      "performance navigation",
      "accessibility overview",
      "accessibility findings",
    ].includes(action)
  ) {
    const p = await page(t, signal);
    valid();
    if (!all)
      return action === "storage summary"
        ? p.storage
        : action === "performance navigation"
          ? p.navigation
          : p.accessibility;
    updates.application = { at, ...p.storage };
    updates.performance = { at, ...p.navigation };
    updates.accessibility = {
      at,
      ...p.accessibility,
      scope:
        "Main light DOM heuristics only. Check computed names and focus in Inspector.",
    };
  }
  if (!all) invalid("Unknown diagnostics command");
  // Never request a cookie jar here. Only reuse an explicitly projected Security result.
  updates.application.cookies = s.cookieProjection ?? {
    attributes: [],
    evidence: "Choose Cookies in Security, then refresh. No metadata loaded.",
  };
  updates.operations = {
    at,
    history: s.events.filter((x) =>
      ["workflow", "extension"].includes(x.source),
    ),
  };
  s.sections = updates;
  if (s.onMessage)
    log.record(s, "browser", "info", "Document metadata refreshed");
  return structuredClone({
    ...log.status(s),
    sections: s.sections,
    samples: s.samples,
    events: s.events,
  });
}
module.exports = { execute, ...log };
