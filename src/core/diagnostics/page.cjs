"use strict";
const elements = require("../elements.cjs");
const { CommandError } = require("../commands.cjs");
// Runs once in Bowl's isolated world. Only counters and measurements cross the boundary.
async function measure() {
  const nav = performance.getEntriesByType("navigation")[0];
  const metric = (v) =>
    Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
  const resources = performance.getEntriesByType("resource");
  const navigation = {
    navigationMs: metric(nav?.duration),
    domReadyMs: metric(nav?.domContentLoadedEventEnd),
    loadMs: metric(nav?.loadEventEnd),
    firstContentfulPaintMs: metric(
      performance.getEntriesByName("first-contentful-paint", "paint")[0]
        ?.startTime,
    ),
    retainedResources: resources.length,
    renderBlocking:
      resources.length && "renderBlockingStatus" in resources[0]
        ? resources.filter((x) => x.renderBlockingStatus === "blocking").length
        : null,
  };
  // Drain buffered entries synchronously. No observer remains in the page.
  function buffered(type) {
    if (!globalThis.PerformanceObserver?.supportedEntryTypes.includes(type))
      return null;
    const observer = new PerformanceObserver(() => {});
    try {
      observer.observe({ type, buffered: true });
      return observer.takeRecords();
    } catch {
      return null;
    } finally {
      observer.disconnect();
    }
  }
  const paints = buffered("largest-contentful-paint"),
    shifts = buffered("layout-shift"),
    tasks = buffered("longtask");
  navigation.provisionalLargestPaintMs = metric(paints?.at(-1)?.startTime);
  navigation.bufferedLongTasks = tasks?.length ?? null;
  navigation.longestTaskMs =
    tasks?.reduce((max, x) => Math.max(max, Math.round(x.duration)), 0) ?? null;
  navigation.provisionalLayoutShift = null;
  if (shifts) {
    let first = 0,
      last = 0,
      total = 0,
      peak = 0;
    for (const e of shifts) {
      if (e.hadRecentInput) continue;
      if (e.startTime - last >= 1000 || e.startTime - first >= 5000 || !total) {
        first = e.startTime;
        total = 0;
      }
      last = e.startTime;
      total += e.value;
      peak = Math.max(peak, total);
    }
    navigation.provisionalLayoutShift = Math.round(10000 * peak) / 10000;
  }
  const storage = {
    localEntries: null,
    sessionEntries: null,
    usageBytes: null,
    quotaBytes: null,
    indexedDBBytes: null,
    cacheBytes: null,
    workerControlled: null,
  };
  try {
    storage.localEntries = localStorage.length;
  } catch {}
  try {
    storage.sessionEntries = sessionStorage.length;
  } catch {}
  try {
    storage.workerControlled = !!navigator.serviceWorker.controller;
  } catch {}
  try {
    const r = await navigator.storage.estimate();
    for (const [k, v] of Object.entries({
      usageBytes: r.usage,
      quotaBytes: r.quota,
      indexedDBBytes: r.usageDetails?.indexedDB,
      cacheBytes: r.usageDetails?.caches,
    }))
      if (Number.isSafeInteger(v) && v >= 0) storage[k] = v;
  } catch {}
  const accessibility = {
    scanned: 0,
    missingAlt: 0,
    controlsWithoutLabelHint: 0,
    emptyButtons: 0,
    headings: 0,
    headingJumps: 0,
    missingLanguage: !document.documentElement.lang,
    landmarks: 0,
    positiveTabIndex: 0,
    brokenLabelReferences: 0,
    brokenDescriptionReferences: 0,
    unfocusableCustomButtons: 0,
    truncated: false,
  };
  let last = 0;
  const walk = document.createTreeWalker(document, NodeFilter.SHOW_ELEMENT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (accessibility.scanned >= 10000) {
      accessibility.truncated = true;
      break;
    }
    accessibility.scanned++;
    if (n.matches("img:not([alt])")) accessibility.missingAlt++;
    if (n.matches("main,nav,header,footer,aside,[role=main],[role=navigation]"))
      accessibility.landmarks++;
    for (const [attr, key] of [
      ["aria-labelledby", "brokenLabelReferences"],
      ["aria-describedby", "brokenDescriptionReferences"],
    ]) {
      const refs = n.getAttribute(attr);
      if (refs === null) continue;
      if (refs.length > 512) {
        accessibility.truncated = true;
        continue;
      }
      const ids = refs.trim().split(/\s+/);
      if (ids.length > 16) accessibility.truncated = true;
      if (ids.slice(0, 16).some((id) => !document.getElementById(id)))
        accessibility[key]++;
    }
    if (
      n.matches("[role=button]:not(button):not([aria-disabled=true])") &&
      n.tabIndex < 0
    )
      accessibility.unfocusableCustomButtons++;
    if (n.tabIndex > 0) accessibility.positiveTabIndex++;
    if (/^H[1-6]$/.test(n.tagName)) {
      const h = Number(n.tagName[1]);
      if (last && h > last + 1) accessibility.headingJumps++;
      last = h;
      accessibility.headings++;
    }
    if (
      n.hasAttribute("aria-label") ||
      n.hasAttribute("aria-labelledby") ||
      n.hasAttribute("title") ||
      n.labels?.length
    )
      continue;
    if (
      n.matches(
        "select,textarea,input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset])",
      )
    )
      accessibility.controlsWithoutLabelHint++;
    if (n.matches("button:empty,[role=button]:empty"))
      accessibility.emptyButtons++;
  }
  return { navigation, storage, accessibility };
}
async function page(t, signal) {
  const doc = t.refs.document,
    frame = await elements.world(t, doc, signal);
  if (!frame.main) throw new CommandError("DENIED", "Main document required");
  const r = await elements.send(t, doc, signal, "Runtime.evaluate", {
    expression: "(" + measure.toString() + ")()",
    contextId: frame.contextId,
    returnByValue: true,
    awaitPromise: true,
  });
  if (r.exceptionDetails || !r.result?.value)
    throw new CommandError("UNAVAILABLE", "Page measurement unavailable");
  return r.result.value;
}
async function networkView(t, signal) {
  const doc = t.refs.document,
    d = t.contents.debugger;
  if (!d.isAttached()) d.attach("1.3");
  const {
    frameTree: { frame },
  } = await elements.send(t, doc, signal, "Page.getFrameTree");
  const main = t.network.document(frame);
  const rows = t.network.rows.filter(
    (x) =>
      x.loaderId && x.loaderId === frame.loaderId && x.frameId === frame.id,
  );
  const types = {},
    sites = { "same-origin": 0, "same-site": 0, "cross-site": 0, unknown: 0 },
    external = new Set();
  let transferredBytes = 0,
    knownSizes = 0,
    failures = 0,
    cached = 0;
  const origin = new URL(t.contents.getURL()).origin;
  const waterfall = rows.map((x) => {
    types[x.type] = (types[x.type] || 0) + 1;
    // The browser's site signal is initiator-relative. Do not guess across redirects.
    const site =
      x.origin === origin
        ? "same-origin"
        : x.documentOrigin === origin &&
            x.redirectFrom === null &&
            ["same-site", "cross-site"].includes(x.site)
          ? x.site
          : "unknown";
    sites[site]++;
    if (x.origin && x.origin !== origin) external.add(x.origin);
    if (x.bytes !== null) {
      knownSizes++;
      transferredBytes += x.bytes;
    }
    if (x.state === "failed" || x.status >= 400) failures++;
    if (x.cache) cached++;
    return {
      id: x.id,
      type: x.type,
      status: x.status,
      state: x.state,
      startedAt: x.startedAt,
      durationMs: x.durationMs,
      bytes: x.bytes,
      cache: x.cache,
      redirectFrom: x.redirectFrom,
      phases: x.phases ?? null,
    };
  });
  const top = (k) =>
    waterfall
      .filter((x) => x[k] !== null)
      .sort((a, b) => b[k] - a[k])
      .slice(0, 5)
      .map((x) => ({ id: x.id, [k]: x[k] }));
  const tls = main?.tls;
  return {
    resources: {
      requests: rows.length,
      transferredBytes,
      knownSizes,
      failures,
      cached,
      types,
      slowest: top("durationMs"),
      largest: top("bytes"),
      documentObserved: !!main,
      evictedInTab: t.network.dropped,
    },
    privacy: {
      sites,
      externalOrigins: [...external].slice(0, 30),
      omittedOrigins: Math.max(0, external.size - 30),
    },
    waterfall,
    connection: {
      scheme: origin.startsWith("https:") ? "HTTPS" : "HTTP",
      state: main?.securityState ?? "insufficient evidence",
      protocol: tls?.protocol ?? null,
      issuer: main?.certificate?.issuer ?? null,
      exactSubjectMatch: main?.certificate?.subjectMatchesHost ?? null,
      validFromEpochSeconds: tls?.validFrom ?? null,
      validToEpochSeconds: tls?.validTo ?? null,
      expired: tls?.validTo != null ? tls.validTo * 1000 < Date.now() : null,
      fingerprint: null,
      chain: null,
    },
    policies: {
      observedAt: main?.startedAt ?? null,
      cspReportOnly: main?.headersObserved
        ? !!main.headers["content-security-policy-report-only"]
        : null,
      ...require("../security/analysis.cjs").analyzeHeaders(origin, main),
    },
  };
}
module.exports = { page, networkView };
