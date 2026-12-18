"use strict";
const { randomBytes } = require("node:crypto");
const { z } = require("zod");
const { CommandError } = require("./commands.cjs");
const { world, send } = require("./elements.cjs");
const id = z.string().min(1).max(64),
  short = z.string().max(160),
  pair = z.strictObject({ key: id, value: short });
const node = z.strictObject({
  ref: id,
  parent: id.nullable(),
  tag: id,
  depth: z.int().min(0).max(64),
  children: z.int().min(0).max(50001),
  visible: z.boolean(),
  enabled: z.boolean(),
  focused: z.boolean(),
  text: short,
  attributes: z.array(pair).max(12),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});
const response = z.strictObject({
  document: id,
  frame: id,
  rows: z.array(node).max(20),
  more: z.boolean(),
  details: z.array(pair).max(40),
});
const params = z.strictObject({
  ref: id.optional(),
  query: short.optional(),
  offset: z.int().min(0).max(50000).optional(),
});
const contexts = new WeakMap();
function inspectPage(key, op, { ref, query = "", offset = 0 }, picked) {
  const scopes = (globalThis.__bowlInspection ??= new Map());
  let state = scopes.get(key);
  if (!state) {
    if (scopes.size >= 6) {
      const oldest = scopes.keys().next().value,
        old = scopes.get(oldest);
      old.observer?.disconnect();
      clearTimeout(old.timer);
      scopes.delete(oldest);
    }
    state = { refs: new Map(), ids: new WeakMap() };
    scopes.set(key, state);
  }
  function identify(n) {
    if (!n) return null;
    let id = state.ids.get(n);
    if (!id) {
      id =
        "n" +
        key +
        "-" +
        Array.from(crypto.getRandomValues(new Uint32Array(3)), (v) =>
          v.toString(36),
        ).join("");
      state.ids.set(n, id);
    }
    if (state.refs.size >= 1024)
      state.refs.delete(state.refs.keys().next().value);
    state.refs.set(id, new WeakRef(n));
    return id;
  }
  const parent = (n) => (n instanceof ShadowRoot ? n.host : n.parentNode);
  const restricted =
    "script,style,template,noscript,object,embed,meta,link,base,textarea,[contenteditable],input[type=hidden],input[type=password],input[type=file],[autocomplete*=password i],[autocomplete*=one-time i],[autocomplete*=cc- i]";
  function allowed(n) {
    if (!n?.isConnected || (n !== document && n.ownerDocument !== document))
      return false;
    let d = 0;
    for (let p = n; p; p = parent(p)) {
      if (
        ++d > 64 ||
        (p instanceof ShadowRoot && p.mode !== "open") ||
        (p.nodeType === 1 &&
          (p.namespaceURI !== "http://www.w3.org/1999/xhtml" ||
            p.matches(restricted)))
      )
        return false;
      if (p === document) return true;
    }
    return false;
  }
  if (op === "picker" && !picked) return null;
  const root = picked || (ref ? state.refs.get(ref)?.deref() : document);
  if (!allowed(root)) return null;
  if (op === "highlight") return root.nodeType === 1 ? root : null;
  const rows = [],
    details = [],
    deadline = performance.now() + 60;
  let more = false,
    seen = 0,
    visited = 0;
  const clean = (s) => {
    s = String(s ?? "").slice(0, 320);
    return /password|token|secret|bearer|cookie|api.key|session|[a-z0-9_=-]{32}|:\/\//i.test(
      s,
    )
      ? ""
      : s
          .replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, " ")
          .trim()
          .slice(0, 160);
  };
  const add = (key, value) => details.push({ key, value: clean(value) });
  const tag = (n) =>
    n instanceof ShadowRoot
      ? "#shadow-root"
      : n.nodeName.toLowerCase().slice(0, 64);
  function* children(n) {
    if (n.shadowRoot) yield n.shadowRoot;
    for (let c = n.firstChild; c; c = c.nextSibling) yield c;
  }
  function describe(n) {
    const e = n.nodeType === 1 ? n : n.parentElement;
    const rect = e?.getBoundingClientRect(),
      style = e && getComputedStyle(e);
    const visible = !!(
      rect?.width &&
      rect.height &&
      e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      style.visibility === "visible"
    );
    let depth = 0;
    for (let p = parent(n); p; p = parent(p)) depth++;
    let text = "";
    if (visible) {
      if (n.nodeType === 3) text = clean(n.substringData(0, 160));
      else
        for (let i = 0; i < 12 && i < n.childNodes.length; i++) {
          const c = n.childNodes[i];
          if (c.nodeType === 3) text += c.substringData(0, 160);
        }
    }
    const attributes = [];
    if (n === e && visible)
      for (const key of [
        "id",
        "class",
        "role",
        "aria-label",
        "aria-expanded",
        "aria-checked",
        "aria-required",
        "placeholder",
        "title",
        "alt",
        "data-testid",
        "type",
      ]) {
        const value = clean(e.getAttribute(key));
        if (value) attributes.push({ key, value });
      }
    return {
      ref: identify(n),
      parent: identify(parent(n)),
      tag: tag(n),
      depth,
      children: Math.min(50001, n.childNodes.length + Number(!!n.shadowRoot)),
      visible,
      enabled: !!e && !e.matches(":disabled,[aria-disabled=true],[inert]"),
      focused: n === document.activeElement,
      text: clean(text),
      attributes,
      x: rect?.x || 0,
      y: rect?.y || 0,
      width: rect?.width || 0,
      height: rect?.height || 0,
    };
  }
  function take(n) {
    if (++visited > 50000 || performance.now() > deadline) {
      more = true;
      return false;
    }
    if (
      ![1, 3, 9, 11].includes(n.nodeType) ||
      !allowed(n) ||
      (n.nodeType === 3 && !n.substringData(0, 160).trim())
    )
      return true;
    if (seen++ < offset) return true;
    if (rows.length === 20) {
      more = true;
      return false;
    }
    rows.push(describe(n));
    return true;
  }
  //SEARCH
  const kinds = {
    tables: "table",
    lists: "ul,ol",
    links: "a[href]",
    forms: "form",
  };
  if (op === "watch" || op === "changes" || op === "unwatch") {
    if (op !== "changes") {
      state.observer?.disconnect();
      clearTimeout(state.timer);
      state.changes = 0;
      state.observer = null;
    }
    if (op === "watch") {
      state.observer = new MutationObserver((records) => {
        state.changes = Math.min(100000, state.changes + records.length);
      });
      state.observer.observe(root, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["class", "hidden", "disabled", "aria-expanded"],
      });
      state.timer = setTimeout(() => {
        state.observer?.disconnect();
        state.observer = null;
      }, 30000);
    }
    add("active", !!state.observer);
    add("changes", state.changes || 0);
  } else if (op === "find" || op === "search" || Object.hasOwn(kinds, op)) {
    const selector = kinds[op] || query.replace(/^\/\/([a-zA-Z][\w-]*)$/, "$1");
    if (
      (op === "find" &&
        !/^(?:[A-Za-z][\w-]*)?(?:[.#][A-Za-z_][\w-]*)?$/.test(selector)) ||
      !selector
    )
      return { invalid: true };
    const needle = query.toLowerCase();
    function walk(base, depth) {
      if (depth >= 63) {
        more = true;
        return false;
      }
      for (const n of children(base)) {
        if (++visited > 50000 || performance.now() > deadline) {
          more = true;
          return false;
        }
        if ((n.nodeType !== 1 && !(n instanceof ShadowRoot)) || !allowed(n))
          continue;
        if (n.nodeType === 1) {
          let match = false;
          if (op === "search") {
            const r = describe(n);
            match =
              r.visible &&
              [r.text, ...r.attributes.map((a) => a.value)].some((v) =>
                v.toLowerCase().includes(needle),
              );
          } else match = n.matches(selector);
          if (match && !take(n)) return false;
        }
        if (!walk(n, depth + 1)) return false;
      }
      return true;
    }
    walk(root, 0);
  } else if (op === "children" || op === "siblings") {
    const base = op === "siblings" ? parent(root) : root;
    if (base)
      for (const c of children(base))
        if ((op !== "siblings" || c !== root) && !take(c)) break;
  } else if (op === "ancestors" || op === "parent") {
    for (let p = parent(root); p; p = parent(p))
      if (!take(p) || op === "parent") break;
  } else take(root);
  const row = rows[0];
  if (row && root.nodeType === 1) {
    const attrs = Object.fromEntries(
      row.attributes.map(({ key, value }) => [key, value]),
    );
    if (op === "style" || op === "box") {
      const style = getComputedStyle(root);
      for (const field of "display position overflow box-sizing width height padding margin border-width border-style border-color color background-color opacity visibility font-size font-weight font-family line-height text-align flex-direction flex-wrap justify-content align-items grid-template-columns gap z-index".split(
        " ",
      ))
        add(field, style.getPropertyValue(field));
      add("scrollWidth", root.scrollWidth);
      add("scrollHeight", root.scrollHeight);
    }
    if (op === "html") {
      const escape = (s) =>
        s
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;")
          .replaceAll('"', "&quot;");
      add(
        "opening",
        "<" +
          escape(row.tag) +
          row.attributes
            .map((a) => " " + a.key + '="' + escape(a.value) + '"')
            .join("") +
          ">",
      );
      add("directText", escape(row.text));
      add("closing", "</" + escape(row.tag) + ">");
    }
    if (op === "accessibility") {
      const role =
        attrs.role ||
        {
          button: "button",
          a: "link",
          select: "combobox",
          input:
            attrs.type === "checkbox"
              ? "checkbox"
              : attrs.type === "radio"
                ? "radio"
                : "textbox",
          img: "img",
          table: "table",
          ul: "list",
          li: "listitem",
        }[row.tag] ||
        "";
      const label = root.labels?.[0];
      add("roleHint", role);
      add(
        "nameHint",
        attrs["aria-label"] ||
          attrs.alt ||
          (label && allowed(label) && describe(label).text) ||
          row.text,
      );
      add("tabIndex", root.tabIndex);
      add("required", root.matches(":required,[aria-required=true]"));
      add("checked", root.matches(":checked,[aria-checked=true]"));
      add("expanded", attrs["aria-expanded"]);
    }
    if (op === "selector") {
      for (const [field, value] of [
        ["testId", attrs["data-testid"]],
        ["id", attrs.id],
        ["name", attrs["aria-label"]],
        ["placeholder", attrs.placeholder],
        ["text", row.text],
        ["css", row.tag],
      ]) {
        if (
          value &&
          value.length < 90 &&
          JSON.stringify({ [field]: value }).length <= 160
        )
          add(field, JSON.stringify({ [field]: value }));
      }
    }
  }
  return { rows, more, details };
}
const colors = {
  showInfo: false,
  contentColor: { r: 70, g: 140, b: 210, a: 0.25 },
  paddingColor: { r: 80, g: 200, b: 110, a: 0.28 },
  borderColor: { r: 240, g: 190, b: 90, a: 0.45 },
  marginColor: { r: 230, g: 130, b: 70, a: 0.26 },
};
const overlays = new WeakMap();
async function clear(t) {
  clearTimeout(overlays.get(t));
  overlays.delete(t);
  await t.view.webContents.debugger
    .sendCommand("Overlay.hideHighlight")
    .catch(() => {});
}
async function pick(t, doc, signal) {
  const d = t.view.webContents.debugger;
  await send(t, doc, signal, "Overlay.enable");
  let listener, cancel, timer;
  const selected = new Promise((resolve) => {
    cancel = () => resolve(null);
    listener = (_e, method, p) => {
      if (method === "Overlay.inspectNodeRequested") resolve(p.backendNodeId);
      if (method === "Overlay.inspectModeCanceled") cancel();
    };
    d.on("message", listener);
    signal.addEventListener("abort", cancel, { once: true });
    timer = setTimeout(cancel, 20000);
  });
  try {
    await send(t, doc, signal, "Overlay.setInspectMode", {
      mode: "searchForNode",
      highlightConfig: colors,
    });
    const id = await selected;
    if (!id) throw new CommandError("CANCELLED", "Picker cancelled or expired");
    return id;
  } finally {
    clearTimeout(timer);
    d.off("message", listener);
    signal.removeEventListener("abort", cancel);
    await d
      .sendCommand("Overlay.setInspectMode", { mode: "none" })
      .catch(() => {});
    await clear(t);
  }
}
async function inspect(t, op, input, signal, owner = t) {
  const parsed = params.safeParse(input);
  if (!parsed.success)
    throw new CommandError("INVALID_ARGUMENTS", "Invalid DOM query");
  if (t.private || !/^https?:\/\//.test(t.contents.getURL()))
    throw new CommandError("DENIED", "Inspection requires a regular web page");
  const doc = t.refs.document,
    frame = await world(t, doc, signal);
  const identity = JSON.stringify([doc, frame.frameId, frame.loaderId]);
  let ctx = contexts.get(owner);
  if (ctx?.identity !== identity) {
    ctx = { identity, key: randomBytes(12).toString("hex") };
    contexts.set(owner, ctx);
  }
  if (op === "clear") {
    await clear(t);
    return {
      rows: [],
      details: [],
      more: false,
      document: doc,
      frame: ctx.key,
    };
  }
  const args = [ctx.key, op, parsed.data].map((value) => ({ value }));
  const group = "inspection-" + randomBytes(8).toString("hex"),
    d = t.view.webContents.debugger;
  try {
    if (op === "picker") {
      const backendNodeId = await pick(t, doc, signal);
      const { object } = await send(t, doc, signal, "DOM.resolveNode", {
        backendNodeId,
        executionContextId: frame.contextId,
        objectGroup: group,
      });
      if (!object.objectId)
        throw new CommandError("STALE", "Selection unavailable");
      args.push({ objectId: object.objectId });
    }
    const result = await send(t, doc, signal, "Runtime.callFunctionOn", {
      executionContextId: frame.contextId,
      functionDeclaration: inspectPage.toString(),
      arguments: args,
      objectGroup: group,
      returnByValue: op !== "highlight",
    });
    if (
      op === "highlight" &&
      result.result.objectId &&
      !result.exceptionDetails
    ) {
      await clear(t);
      await send(t, doc, signal, "Overlay.enable");
      try {
        await send(t, doc, signal, "Overlay.highlightNode", {
          objectId: result.result.objectId,
          highlightConfig: colors,
        });
      } finally {
        overlays.set(
          t,
          setTimeout(() => void clear(t), 1200),
        );
      }
      return {
        rows: [],
        details: [],
        more: false,
        document: doc,
        frame: ctx.key,
      };
    }
    if (result.result.value?.invalid)
      throw new CommandError(
        "INVALID_ARGUMENTS",
        "Use tag, #id, .class, tag.class or //tag",
      );
    if (result.exceptionDetails || !result.result.value)
      throw new CommandError(
        "STALE",
        "Node unavailable. Refresh this document.",
      );
    return response.parse({
      ...result.result.value,
      document: doc,
      frame: ctx.key,
    });
  } finally {
    await d
      .sendCommand("Runtime.releaseObjectGroup", { objectGroup: group })
      .catch(() => {});
  }
}
module.exports = { inspect, params, response, inspectPage };
