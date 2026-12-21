"use strict";
const { randomUUID } = require("node:crypto");
const { CommandError, guard } = require("../commands.cjs");
const { safeExport } = require("../../main/safe-export.cjs");
const { session } = require("./session.cjs");
const groups = [
  "network",
  "performance",
  "security",
  "application",
  "privacy",
  "accessibility",
  "timeline",
  "operations",
];
function check(ok) {
  if (!ok)
    throw new CommandError(
      "INVALID_ARGUMENTS",
      "Choose available sections and preview again before export",
    );
}
function preview(s, requested) {
  const keys = requested === undefined ? groups : requested.split(",");
  check(
    keys.length &&
      keys.length <= groups.length &&
      keys.every((k) => groups.includes(k)) &&
      new Set(keys).size === keys.length,
  );
  const data = {};
  for (const k of keys) {
    if (k === "timeline")
      data.timeline = { events: s.events, discarded: s.discarded };
    else if (k === "performance")
      data.performance = {
        navigation: s.sections.performance ?? null,
        samples: s.samples,
      };
    else if (s.sections[k]) data[k] = s.sections[k];
  }
  check(Object.keys(data).length > 0);
  const now = Date.now();
  const report = structuredClone({
    format: "bowl-diagnostics",
    version: 1,
    title: "Bowl developer observations",
    browserVersion: require("../../../package.json").version,
    generatedAt: new Date(now).toISOString(),
    scope: { origin: s.origin, session: s.id },
    durationMs: now - s.started,
    summary: Object.keys(data).join(", "),
    sections: data,
    recommendations: [
      "Check missing evidence with an authorized local fixture. Review policies in application context. Test labels and focus with a keyboard.",
    ],
    limitations: [
      "Passive sample only. Missing metrics are unknown. No compliance, security or population performance verdict.",
      "Process working sets may share memory. Resource observations require opt-in capture.",
    ],
    appendix:
      "Timestamps use Unix milliseconds unless labeled otherwise. Sizes use bytes unless marked KiB.",
  });
  if (Buffer.byteLength(JSON.stringify(report, null, 2)) > 512 * 1024)
    throw new CommandError("LIMIT", "Select fewer report sections");
  const id = randomUUID();
  s.review = { id, report, expires: now + 60000 };
  return { id, report: structuredClone(report) };
}
const escape = (x) =>
  x.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
function cell(value) {
  const s = String(value ?? "").replace(/[\x00-\x1f]/g, " ");
  return (
    '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"'
  );
}
// Static ASCII text and standard font only. No annotations, actions, links or attachments.
function pdf(text) {
  const lines = text
    .replace(/[^\x20-\x7e\n]/g, "?")
    .split("\n")
    .flatMap((l) => l.match(/.{1,94}/g) || [""]);
  const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
    ],
    kids = [];
  for (let i = 0; i < lines.length; i += 62) {
    const stream =
      "BT /F1 9 Tf 36 803 Td 12 TL\n" +
      lines
        .slice(i, i + 62)
        .map((l) => "(" + l.replace(/[()\\]/g, (c) => "\\" + c) + ") Tj T*")
        .join("\n") +
      "\nET\n";
    const n = objects.length + 1;
    kids.push(n + " 0 R");
    objects.push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents " +
        (n + 1) +
        " 0 R >>",
      "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
    );
  }
  objects[1] =
    "<< /Type /Pages /Count " +
    kids.length +
    " /Kids [" +
    kids.join(" ") +
    "] >>";
  let out = "%PDF-1.4\n",
    xref = "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
  objects.forEach((o, i) => {
    xref += String(out.length).padStart(10, "0") + " 00000 n \n";
    out += i + 1 + " 0 obj\n" + o + "\nendobj\n";
  });
  return (
    out +
    xref +
    "trailer\n<< /Root 1 0 R /Size " +
    (objects.length + 1) +
    " >>\nstartxref\n" +
    out.length +
    "\n%%EOF\n"
  );
}
function encode(report, format) {
  const raw = JSON.stringify(report, null, 2) + "\n";
  if (format === "json") return raw;
  if (format === "html")
    return (
      '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'"><title>Bowl observations</title><h1>Bowl developer observations</h1><pre>' +
      escape(raw) +
      "</pre>"
    );
  if (format === "pdf") return pdf(raw);
  check(format === "csv");
  const rows = [["section", "field", "value"]];
  function collect(key, path, x) {
    if (x && typeof x === "object")
      for (const [k, v] of Object.entries(x))
        collect(key, path ? path + "." + k : k, v);
    else rows.push([key, path, x]);
  }
  for (const [k, v] of Object.entries(report.sections)) collect(k, "", v);
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
async function save(t, [id, format], signal, { dialog, window, active }) {
  const s = session(t),
    r = s.review;
  function valid() {
    guard(signal);
    check(
      active(t) &&
        s === session(t) &&
        s.review === r &&
        r &&
        r.id === id &&
        Date.now() < r.expires,
    );
  }
  valid();
  const body = encode(r.report, format);
  if (Buffer.byteLength(body) > 1048576)
    throw new CommandError("LIMIT", "Export exceeds 1 MiB");
  const dest = await dialog.showSaveDialog(window(), {
    title: "Save reviewed Bowl diagnostics",
    defaultPath: "bowl-diagnostics." + format,
    filters: [{ name: "Bowl diagnostics", extensions: [format] }],
  });
  valid();
  if (dest.canceled || !dest.filePath)
    throw new CommandError("CANCELLED", "Report cancelled");
  await safeExport(dest.filePath, body, valid);
  s.review = null;
  return { format, bytes: Buffer.byteLength(body) };
}
module.exports = { preview, encode, save, groups, cell };
