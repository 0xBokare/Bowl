"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  { EventEmitter } = require("node:events");
const d = require("../src/core/diagnostics/index.cjs"),
  r = require("../src/core/diagnostics/report.cjs");
const { Capture } = require("../src/core/network/capture.cjs");
const make = () => ({
  id: 1,
  contents: Object.assign(new EventEmitter(), {
    getURL: () => "https://example.test/path?secret",
    isDestroyed: () => false,
    isCrashed: () => false,
    getOSProcessId: () => 4,
  }),
  refs: { document: "A" },
  network: new Capture(),
});
const host = {
  app: { getAppMetrics: () => [] },
  win: { webContents: { getOSProcessId: () => 5 } },
  tabs: new Map(),
  jobs: new Map(),
  active: () => true,
};
const ask = (t, cmd, args = [], h = host) =>
  d.execute(t, cmd, args, new AbortController().signal, h);
test("private, inactive, frame and stale report scope", async () => {
  const t = make();
  t.private = true;
  await assert.rejects(ask(t, "diagnostics refresh"), { code: "DENIED" });
  t.private = false;
  await assert.rejects(
    ask(t, "diagnostics start", [], { active: () => false }),
    { code: "DENIED" },
  );
  t.frameSelection = {};
  assert.throws(() => d.session(t));
  t.frameSelection = null;
  const review = await ask(t, "report preview");
  t.refs.document = "B";
  await assert.rejects(ask(t, "report export", [review.id, "json"]));
  assert.throws(() => r.preview(d.session(t), "__proto__"));
});
test("1000 sentinel events stay bounded and never copy text, stacks or page objects", async () => {
  const t = make(),
    other = make();
  await ask(t, "diagnostics start");
  await ask(t, "diagnostics start");
  assert.equal(t.contents.listenerCount("console-message"), 1);
  for (let i = 0; i < 1000; i++)
    t.contents.emit("console-message", {
      level: i % 2 ? "error" : "warning",
      message: "Uncaught secret" + i,
      sourceId: "secret",
    });
  const s = d.session(t);
  assert.equal(s.events.length, 200);
  assert.equal(s.discarded, 801);
  assert.equal((await ask(t, "console errors")).events.length, 50);
  assert.equal(d.session(other).events.length, 0);
  assert(!JSON.stringify(s.events).includes("secret"));
  t.contents.emit("console-message", {}, 3, "Uncaught secret");
  assert.equal(s.events.at(-1).count, 2);
  await ask(t, "console clear");
  assert.equal(s.events.length, 0);
  d.reset(t);
  assert.equal(t.contents.listenerCount("console-message"), 0);
});
test("100 sessions drain samplers, listeners, review authority and capture history", async () => {
  const t = make();
  for (let i = 0; i < 100; i++) {
    t.refs.document = String(i);
    await ask(t, "diagnostics start");
    await ask(t, "performance start", ["2"]);
    const s = d.session(t);
    assert.equal((await ask(t, "diagnostics status")).sampling, true);
    await ask(t, "performance stop");
    assert.equal((await ask(t, "diagnostics status")).sampling, false);
    assert.equal(s.interval, null);
    await ask(t, "diagnostics stop");
    assert.equal(t.contents.listenerCount("console-message"), 0);
    d.reset(t);
    assert.notEqual(d.session(t), s);
  }
  for (let i = 0; i < 100; i++) await ask(t, "performance overview");
  assert.equal(d.session(t).samples.length, 60);
  await assert.rejects(ask(t, "performance start", ["0"]));
});
test("metadata projections, immutable previews, format limits and native cancellation", async () => {
  const t = make(),
    s = d.session(t);
  d.note(t, {
    ok: true,
    command: "security cookies",
    documentId: "A",
    data: {
      rows: [
        { name: "secret", value: "secret", path: "/secret", session: true },
      ],
    },
  });
  assert(!JSON.stringify(s.cookieProjection).includes("secret"));
  s.sections.application = { label: "<script>test</script>", sheet: "=1+1" };
  const start = performance.now();
  for (let i = 0; i < 100; i++) {
    const x = r.preview(s, "application").report;
    assert(!r.encode(x, "html").includes("<script>"));
    assert(r.encode(x, "csv").includes("'=1+1"));
    assert(r.encode(x, "pdf").startsWith("%PDF-"));
    assert(!r.encode(x, "json").includes("secret"));
  }
  console.log("REPORT_100_MS", performance.now() - start);
  const p = r.preview(s, "application");
  p.report.sections.application.label = "changed";
  assert.notEqual(s.review.report.sections.application.label, "changed");
  await assert.rejects(
    ask(t, "report export", [p.id, "json"], {
      ...host,
      dialog: { showSaveDialog: async () => ({ canceled: true }) },
      window: () => null,
    }),
    { code: "CANCELLED" },
  );
  await assert.rejects(
    ask(t, "report export", [p.id, "json"], {
      ...host,
      dialog: {
        showSaveDialog: async () => {
          t.refs.document = "other";
          return { filePath: "/unreachable" };
        },
      },
      window: () => null,
    }),
  );
  s.sections.application = { value: "x".repeat(524288) };
  assert.throws(() => r.preview(s), { code: "LIMIT" });
});
test("500 synthetic network requests in 100 sessions, phase offsets and unavailable evidence", () => {
  const c = new Capture();
  for (let j = 0; j < 100; j++) {
    c.mode = "capturing";
    for (let i = 0; i < 5; i++) {
      const requestId = String(i);
      c.event("Network.requestWillBeSent", {
        requestId,
        timestamp: 10,
        type: "Document",
        request: {
          url: "https://example.test/?secret",
          headers: { Authorization: "secret" },
        },
      });
      c.event("Network.responseReceived", {
        requestId,
        type: "Document",
        response: {
          status: 200,
          securityDetails: {
            protocol: "TLS 1.3",
            issuer: "Example CA",
            subjectName: "example.test",
          },
          headers: { "Content-Security-Policy-Report-Only": "secret" },
          timing: {
            requestTime: 10,
            receiveHeadersStart: 45,
            sslStart: -1,
            sslEnd: -1,
          },
        },
      });
      c.event("Network.loadingFinished", {
        requestId,
        timestamp: 10.1,
        encodedDataLength: 150,
      });
    }
    c.pause("stopped");
    assert.equal(c.pending.size, 0);
    const x = c.list()[0];
    assert.equal(x.phases.firstHeaderMs, 45);
    assert.equal(x.phases.downloadMs, 55);
    assert.equal(x.phases.secureMs, null);
    assert(!c.export().includes("secret"));
    assert(!c.export().includes("Example CA"));
    c.clear();
  }
});
test("loopback lab serves independent policy and timing fixtures", async (t) => {
  const server = require("../demo/diagnostics.cjs")();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  assert.equal(server.address().address, "127.0.0.1");
  const get = (path) =>
    fetch("http://127.0.0.1:" + server.address().port + path, {
      redirect: "manual",
    });
  for (const [path, status] of Object.entries({
    "/": 200,
    "/demo.js": 200,
    "/demo.css": 200,
    "/missing": 404,
    "/failure": 500,
    "/redirect": 302,
    "/slow": 200,
  }))
    assert.equal((await get(path)).status, status);
  assert.match(
    (await get("/square.svg")).headers.get("cache-control"),
    /max-age/,
  );
  assert.ok(
    (await get("/report-only")).headers.has(
      "content-security-policy-report-only",
    ),
  );
});
