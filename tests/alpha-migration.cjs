// Run from a full clone. Only the pinned settings modules touch temporary synthetic data.
"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { execFileSync } = require("node:child_process");
const { createStore } = require("../src/main/settings/store.cjs");
const revisions = [
  "d09bd705c0c93a8d31ef83e8e81932c9755752ef",
  "79a224bd82f4d6348b283dae5623878c40875840",
  "5a8c995f8171d15c413d8132dd2f3d5d3eb180fe",
  "4e8401c510ab5bc3c39f83074ded395a02362a39",
];
for (const rev of revisions) {
  const temp = fs.mkdtempSync(path.resolve(".alpha-migration-"));
  try {
    const files = ["src/main/settings/store.cjs", "src/main/ipc/contracts.cjs"];
    if (rev === revisions.at(-1)) files.push("src/shared/providers.json");
    for (const file of files) {
      const target = path.join(temp, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, execFileSync("git", ["show", rev + ":" + file]));
    }
    const old = require(path.join(temp, files[0])),
      root = path.join(temp, "profile"),
      backup = path.join(temp, "backup");
    const initial = old.createStore(root);
    const preferences = {
      ...initial.settings(),
      theme: "light",
      homepage: "https://fixture.test/",
      terminalFontSize: 16,
      searchEngine: "bing",
    };
    initial.saveSettings(preferences);
    const item = {
      url: "https://fixture.test/page",
      title: "Sample",
      private: false,
    };
    initial.record(item);
    initial.bookmark(item);
    fs.cpSync(root, backup, { recursive: true });
    for (let i = 0; i < 2; i++) {
      const next = createStore(root);
      assert(!next.profileLocked());
      for (const [key, v] of Object.entries(preferences))
        assert.deepEqual(next.settings()[key], v, key);
      assert.deepEqual(next.library(), initial.library());
      next.saveSettings(next.settings());
    }
    const rollback = old.createStore(backup);
    assert.deepEqual(rollback.settings(), preferences);
    assert.deepEqual(rollback.library(), initial.library());
    console.log("PROFILE_ROUNDTRIP_PASS", rev);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
