"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const {
  makeRecord,
  schema,
} = require("../src/main/browser/session-restore.cjs");
const { chromeShortcut } = require("../src/main/browser/editing.cjs");
const { createStore } = require("../src/main/settings/store.cjs");
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "alpha-profile-"));
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
  return dir;
}
test("pins refer to eligible roots after private and sensitive exclusions", () => {
  const tabs = [
    "https://private.test/",
    "https://example.test/?secret",
    "https://one.test/",
    "https://two.test/",
  ].map((url, id) => ({ id, url, pinned: id !== 2, private: id === 0 }));
  const record = makeRecord(tabs, 3);
  assert.deepEqual(schema.parse(record), {
    version: 1,
    tabs: ["https://one.test/", "https://two.test/"],
    active: 1,
    pinned: [1],
  });
  for (const pinned of [[2], [-1], [1, 1], [0.2]])
    assert(!schema.safeParse({ ...record, pinned }).success);
  assert.equal(makeRecord(tabs.slice(0, 2), 0), null);
});
test("hard reload requires the exact browser chord", () => {
  const input = { type: "keyDown", key: "R", control: true, shift: true };
  assert.equal(chromeShortcut(input), "hard-reload");
  assert.equal(chromeShortcut({ ...input, shift: false }), "reload");
  assert.equal(chromeShortcut({ ...input, alt: true }), null);
});
test("malformed and future preferences remain unchanged and do not start recording", (t) => {
  for (const bytes of [
    "{bad",
    JSON.stringify({ ...createStore(temp(t)).settings(), future: 1 }),
    "x".repeat(2000001),
  ]) {
    const dir = temp(t),
      file = path.join(dir, "zero-settings.json");
    fs.writeFileSync(file, bytes);
    for (let i = 0; i < 2; i++) {
      const store = createStore(dir);
      assert(store.settingsLocked());
      assert.throws(() => store.saveSettings(store.settings()), /preserved/);
      assert.equal(store.record({ url: "https://sample.test/" }), false);
      assert.equal(fs.readFileSync(file, "utf8"), bytes);
    }
  }
});
test("unreadable library is preserved independently of settings and interrupted writes", (t) => {
  const dir = temp(t),
    file = path.join(dir, "zero-library.json");
  fs.writeFileSync(file, "bad");
  fs.writeFileSync(file + ".orphan.tmp", "broken");
  const store = createStore(dir);
  assert(store.profileLocked());
  assert(!store.settingsLocked());
  assert.throws(() => store.clearHistory(), /preserved/);
  store.saveSettings({
    ...store.settings(),
    searchEngine: "bing",
    homepage: "https://example.test/",
  });
  const next = createStore(dir);
  assert.equal(next.settings().searchEngine, "bing");
  assert.equal(next.settings().homepage, "https://example.test/");
  assert.equal(fs.readFileSync(file, "utf8"), "bad");
});
test("symbolic profile entries are never followed", (t) => {
  const dir = temp(t),
    file = path.join(dir, "zero-settings.json");
  fs.symlinkSync("missing", file);
  assert(createStore(dir).settingsLocked());
  assert(fs.lstatSync(file).isSymbolicLink());
});
test("restore reserves room for late active and pinned roots without reordering", () => {
  const tabs = Array.from({ length: 12 }, (_, id) => ({
    id,
    url: `https://x${id}.test/`,
    pinned: id === 10,
  }));
  const saved = schema.parse(makeRecord(tabs, 11));
  assert.deepEqual(saved.tabs, [...tabs.slice(0, 8), ...tabs.slice(10)].map(t => t.url));
  assert.equal(saved.active, 9);
  assert.deepEqual(saved.pinned, [8]);
  for (const tab of tabs) tab.pinned = tab.id !== 11;
  assert.equal(makeRecord(tabs, 11).tabs[9], tabs[11].url);
  tabs[11].private = true;
  tabs[10].url += "?key=excluded";
  assert.deepEqual(makeRecord(tabs, 11).tabs, tabs.slice(0, 10).map(t => t.url));
  assert.equal(makeRecord(tabs, 11).active, 0);
});
