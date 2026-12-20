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
test("fresh installs use Yandex, preserve every saved selection and repair only the invalid provider", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "bowl-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.equal(createStore(dir).settings().searchEngine, "yandex");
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
      Object.hasOwn(providers, searchEngine) ? searchEngine : "yandex",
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
    "https://yandex.com/search/?text=hello+world",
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
    assert.notEqual(url.hostname, "yandex.com");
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
