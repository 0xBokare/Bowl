"use strict";
const { point } = require("./browser-menu.cjs");
const { z } = require("zod");
const { safeURL } = require("../../core.cjs");
const target = point.extend({
  tabId: z.number().int().positive(),
  documentId: z.string().min(1).max(256),
});
function selection(tabs, t, right) {
  const list = [...tabs.values()];
  return (right ? list.slice(list.indexOf(t) + 1) : list).filter(
    (x) => x !== t && !x.pinned && x.private === t.private,
  );
}
function tabMenu({
  Menu,
  win,
  input,
  tabs,
  executor,
  dialog,
  add,
  close,
  state,
  isClosing,
}) {
  const p = target.parse(input),
    tab = tabs.get(p.tabId);
  const valid = (t, doc) =>
    !!t &&
    !isClosing() &&
    !win.isDestroyed() &&
    tabs.get(t.id) === t &&
    !t.retiring &&
    t.refs.document === doc;
  const ready = (t) =>
    !executor.jobs.has(t.id) && !executor.recoveries.has(t.id);
  if (!valid(tab, p.documentId)) throw Error("Tab changed");
  const item = (label, fn, enabled = true) => ({
    label,
    enabled,
    click: () => {
      if (valid(tab, p.documentId))
        void Promise.resolve()
          .then(fn)
          .catch(() => {
            if (!isClosing() && !win.isDestroyed())
              dialog.showErrorBox(
                "Tab unavailable",
                "Check for active operations or a changed document.",
              );
          });
    },
  });
  const bulk = (right) => {
    const selected = selection(tabs, tab, right).map((t) => [
      t,
      t.refs.document,
    ]);
    return item(
      right ? "Close tabs to the right" : "Close other tabs",
      async () => {
        if (
          (
            await dialog.showMessageBox(win, {
              type: "question",
              message: "Close " + selected.length + " unpinned tabs?",
              detail:
                "Unsaved page content may be lost. Pinned tabs and tabs in the other browsing mode are excluded.",
              buttons: ["Cancel", "Close tabs"],
              defaultId: 0,
              cancelId: 0,
            })
          ).response !== 1
        )
          return;
        for (const [t, doc] of selected) {
          if (
            !valid(tab, p.documentId) ||
            !valid(t, doc) ||
            !ready(t) ||
            !selection(tabs, tab, right).includes(t)
          )
            throw Error();
          await close(t.id);
        }
      },
      selected.length > 0 && selected.every(([t]) => ready(t)),
    );
  };
  let url;
  try {
    url = safeURL(tab.contents.getURL());
  } catch {}
  const items = [
    item(tab.pinned ? "Unpin tab" : "Pin tab", () => {
      tab.pinned = !tab.pinned;
      const entries = [...tabs].sort(
        (a, b) => Number(!!b[1].pinned) - Number(!!a[1].pinned),
      );
      tabs.clear();
      for (const [id, t] of entries) tabs.set(id, t);
      state();
    }),
    item(
      "Duplicate tab",
      () => {
        if (!ready(tab) || !url || safeURL(tab.contents.getURL()) !== url)
          throw Error();
        const copy = add(tab.private, false);
        tabs.get(copy).pendingRestore = url;
        // A duplicate has fresh references and grants. Load when first selected.
        state();
      },
      !!url && ready(tab) && tabs.size < 24,
    ),
    { type: "separator" },
    item("Close tab", () => close(tab.id), ready(tab)),
    bulk(false),
    bulk(true),
  ];
  return new Promise((resolve) =>
    Menu.buildFromTemplate(items).popup({
      window: win,
      x: p.x,
      y: p.y,
      callback: () => resolve(true),
    }),
  );
}
module.exports = { tabMenu, selection };
