import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  addressTarget,
  providers,
  promptFor,
} from "../src/shared/navigation.mjs";
const require = createRequire(import.meta.url),
  { defaults, settingsSchema } = require("../src/main/ipc/contracts.cjs"),
  { createStore } = require("../src/main/settings/store.cjs");
test("fresh installs use DuckDuckGo, preserve every saved selection and repair only the invalid provider", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "bowl-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.equal(createStore(dir).settings().searchEngine, "duckduckgo");
  for (const searchEngine of [
    ...Object.keys(providers),
    undefined,
    null,
    "fake",
  ]) {
    const old = { ...defaults, theme: "light", searchEngine };
    delete old.showHome;
    delete old.shortcuts;
    writeFileSync(join(dir, "zero-settings.json"), JSON.stringify(old));
    const saved = createStore(dir).settings();
    assert.equal(
      saved.searchEngine,
      Object.hasOwn(providers, searchEngine) ? searchEngine : "duckduckgo",
    );
    assert.equal(saved.theme, "light");
  }
  assert(
    !settingsSchema.safeParse({ ...defaults, searchEngine: "fake" }).success,
  );
  assert(
    !settingsSchema.safeParse({
      ...defaults,
      shortcuts: [{ name: "unsafe", url: "javascript:alert(1)" }],
    }).success,
  );
});
test("provider switching, single encoding and international searches", () => {
  assert.equal(promptFor("yandex"), "Search Yandex or type a URL");
  assert.equal(
    addressTarget("hello world", defaults),
    "https://duckduckgo.com/?q=hello+world",
  );
  for (const searchEngine of Object.keys(providers))
    for (const value of [
      "hello world",
      "नमस्ते दुनिया",
      "महाराष्ट्र माझा",
      "猫 🐾",
      "C++ & 100%",
      "%2F?",
      "42",
      "2 + 3 = ?",
    ]) {
      const url = new URL(addressTarget(value, { searchEngine }));
      assert.equal(url.origin, new URL(providers[searchEngine].base).origin);
      assert.deepEqual(
        [...url.searchParams],
        [[providers[searchEngine].parameter, value]],
      );
    }
});
test("navigation never becomes a search", () => {
  for (const v of [
    "localhost:8080",
    "[::1]:3175/path",
    "127.0.0.1:9001",
    "192.168.0.1",
    "demo.test:8123/?x=y",
    "https://example.org/?q=one&b=2",
    "http://[2001:db8::1]:80/",
    "https://example.org/path name",
  ]) {
    const url = new URL(addressTarget(v, defaults));
    assert.notEqual(url.hostname, "duckduckgo.com");
    if (v.includes("q=one")) assert.equal(url.search, "?q=one&b=2");
  }
});
test("reject local paths, malformed URLs, credential forms, shell and privileged input", () => {
  for (const q of [
    "file:///tmp/local",
    "bowl://settings",
    "javascript:alert(1)",
    "data:text/html,a",
    "chrome://flags",
    "/home/test",
    "C:\\private",
    "./path",
    "~/file",
    "sudo apt update",
    "ssh user@host",
    "curl localhost",
    "a@b.net",
    "token=private",
    "https://abc:def@localhost",
    "localhost:65536",
    "http://",
    "\nhello",
    "x".repeat(2049),
  ])
    assert.equal(addressTarget(q, defaults), "", q);
});
test("scoped history removal and bookmark edits survive restart", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "bowl-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const store = createStore(dir),
    url = "https://test.invalid/";
  store.bookmark({ private: false, url, title: "One" });
  store.record({ private: false, url, title: "One" });
  store.changeEntries({ action: "edit", url, title: "Two", folder: "Local" });
  store.changeEntries({ action: "delete", kind: "history", urls: [url] });
  const copy = createStore(dir).library();
  assert.equal(copy.history.length, 0);
  assert.equal(copy.bookmarks[0].folder, "Local");
  assert.equal(copy.bookmarks[0].title, "Two");
  assert.throws(() =>
    store.changeEntries({
      action: "delete",
      kind: "bookmarks",
      urls: ["file:///tmp/file"],
    }),
  );
});
test("bulk selections preserve pinned, unrelated and private tabs", () => {
  const { selection } = require("../src/main/browser/tab-menu.cjs");
  const tabs = new Map([
    [1, { id: 1 }],
    [2, { id: 2 }],
    [3, { id: 3, pinned: true }],
    [4, { id: 4, private: true }],
    [5, { id: 5 }],
  ]);
  assert.deepEqual(
    selection(tabs, tabs.get(2), true).map((t) => t.id),
    [5],
  );
  assert.deepEqual(
    selection(tabs, tabs.get(2), false).map((t) => t.id),
    [1, 5],
  );
});
test("stored theme survives migration and new profiles follow the desktop", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "bowl-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert(createStore(dir).settings().followSystem);
  const old = { ...defaults, theme: "light" };
  delete old.followSystem;
  writeFileSync(join(dir, "zero-settings.json"), JSON.stringify(old));
  assert.equal(createStore(dir).settings().followSystem, false);
  assert.equal(createStore(dir).settings().theme, "light");
});
test("trusted search inputs route supported internal pages without network navigation", async () => {
  const { shellTarget } = await import("../src/shared/navigation.mjs");
  for (const url of [
    "bowl://history",
    "bowl://settings/privacy",
    "bowl://newtab",
  ]) {
    assert.equal(shellTarget(url, defaults), url);
    assert.equal(addressTarget(url, defaults), "");
  }
  for (const value of [
    "bowl://unknown",
    "a..invalid",
    "example.org:999999",
    "host?token=demo",
  ])
    assert.equal(shellTarget(value, defaults), "");
});
test("address display preserves the actual host without user information", () => {
  const { displayURL } = require("../src/main/browser/address.cjs");
  assert.equal(
    displayURL("https://name:pass@sample.test:8030/a"),
    "https://sample.test:8030/a",
  );
  assert.equal(displayURL("data:text/plain,test"), "");
});
test("selection review requires non-editable bounded text and an unchanged document", () => {
  const { installEditing } = require("../src/main/browser/editing.cjs");
  let capture,
    items,
    doc = 1,
    selected = null;
  const wc = {
    on: (_, cb) => {
      capture = cb;
    },
    isDestroyed: () => false,
  };
  const Menu = {
    buildFromTemplate: (v) => {
      items = v;
      return { popup() {} };
    },
  };
  installEditing(wc, Menu, () => ({}), {
    reviewSearch: (t) => (selected = t),
    context: () => doc,
  });
  const action = (selectionText, isEditable = false) => {
    capture(null, { selectionText, isEditable });
    return items.find((i) => i.label?.startsWith("Review search"));
  };
  assert(!action("secret", true));
  assert(!action("x".repeat(257)));
  assert(!action("line\nfeed"));
  const stale = action("review");
  doc++;
  stale.click();
  assert.equal(selected, null);
  action("मराठी").click();
  assert.equal(selected, "मराठी");
});
test("unknown settings routes cannot become searches or privileged destinations", async () => {
  const { shellTarget } = await import("../src/shared/navigation.mjs");
  for (const q of [
    "bowl://settings/future",
    "bowl://settings/../about",
    "bowl://settings/system?script",
  ])
    assert.equal(shellTarget(q, defaults), "");
});
