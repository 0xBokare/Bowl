"use strict";
// Actual native screenshots with isolated profiles; no production credentials.
const { app, BrowserWindow } = require("electron");
require("electron").nativeTheme.themeSource = "light";
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { execFileSync, spawn } = require("node:child_process");
const output = path.resolve("test-diagnostics", "phase191");
fs.mkdirSync(output, { recursive: true });
const root = path.resolve(".");
const started = performance.now();
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "bowl-ui-"));
app.setPath("userData", profile);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function main() {
  require(path.join(root, "src/main.cjs"));
  await app.whenReady();
  const w = await until(() => BrowserWindow.getAllWindows()[0], "main window");
  w.setBounds({ x: 40, y: 40, width: 1280, height: 850 });
  const ui = (s) => w.webContents.executeJavaScript(s),
    call = (name, ...args) =>
      ui(
        "window.zero." +
          name +
          "(" +
          args.map((x) => JSON.stringify(x)).join(",") +
          ")",
      );
  const focus = async () => {
    w.focus();
    w.webContents.focus();
    await until(() => w.isFocused() && w.webContents.isFocused(), "main focus");
  };
  const layout = (q) => call("layout", q);
  const tool = async (name) => {
    await focus();
    await layout({ action: "mode", kind: "workspace", mode: "docked" });
    await layout({ action: "side", side: "right" });
    await layout({ action: "tool", tool: name });
  };
  async function until(fn, name) {
    for (let i = 0; i < 150; i++) {
      try {
        const v = await fn();
        if (v) return v;
      } catch {}
      await wait(100);
    }
    throw Error("Visual probe timeout: " + name);
  }
  const stats = {},
    metrics = () =>
      app.getAppMetrics().map(({ type, memory, cpu }) => ({
        type,
        kib: memory.workingSetSize,
        cpu: cpu.percentCPUUsage,
      }));
  const check = (s) => until(() => ui(s), s),
    visible = (s) =>
      check(
        "!!document.querySelector(" +
          JSON.stringify(s) +
          ")?.getClientRects().length",
      );
  const click = async (s) => {
    await visible(s);
    await ui("document.querySelector(" + JSON.stringify(s) + ").click()");
  };
  const shot = async (name, popup = false) => {
    await wait(400);
    execFileSync("scrot", [
      ...(popup ? [] : ["-u"]),
      "-o",
      path.join(output, name + ".png"),
    ]);
    console.log("UI_CAPTURE", name);
  };
  const set = async (s, v) =>
    ui(
      "(()=>{const e=document.querySelector(" +
        JSON.stringify(s) +
        ');e.focus();Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),"value").set.call(e,' +
        JSON.stringify(v) +
        ');e.dispatchEvent(new Event(e.tagName==="SELECT"?"change":"input",{bubbles:true}))})()',
    );
  const ok = async (line) => {
    const r = await call("command", line);
    assert(r.ok, JSON.stringify(r));
    return r.data;
  };
  const hide = () =>
    layout({ action: "mode", kind: "workspace", mode: "hidden" });
  const enter = async (v) => {
    await set("#url", v);
    await wait(80);
    stats.submittedAt = performance.now();
    await ui('document.querySelector("#nav").requestSubmit()');
  };
  await focus();
  await visible(".phase8-new-tab img");
  await check('document.documentElement.dataset.theme==="light"');
  stats.startMs = performance.now() - started;
  stats.before = metrics();
  assert.equal((await call("getSettings")).searchEngine, "yandex");
  await shot("fresh-light");
  for (const [width, height] of [
    [1024, 768],
    [1280, 720],
    [1920, 1080],
    [1366, 768],
  ]) {
    w.setBounds({ x: 15, y: 15, width, height });
    await wait(300);
    assert(
      await ui(
        'document.querySelector("#browser-menu").getBoundingClientRect().right<=innerWidth && document.querySelector("#url").offsetWidth>110',
      ),
    );
    await shot("home-" + width);
  }
  const theme = performance.now();
  require("electron").nativeTheme.themeSource = "dark";
  await check('document.documentElement.dataset.theme==="dark"');
  stats.themeMs = performance.now() - theme;
  await shot("home-dark");

  const beforeSettings=await call("getState");
  await enter("bowl://settings/search");
  await visible('[aria-label="Search engine"]');
  stats.settingsMs = performance.now() - stats.submittedAt;
  for (const provider of ["google", "duckduckgo", "bing", "yandex"]) {
    await set('[aria-label="Search engine"]', provider);
    await until(
      async () => (await call("getSettings")).searchEngine === provider,
      provider,
    );
    await check(
      'document.querySelector("#url").placeholder.toLowerCase().includes("' +
        provider +
        '")',
    );
  }
  await shot("yandex");
  const settingsFilter = performance.now();
  await set('[aria-label="Search settings"]', "yandex");
  await visible(".pref-results button");
  stats.settingsFilterMs = performance.now() - settingsFilter;
  await shot("filter");
  await click(".pref-results button");
  await visible(".pref-heading");
  for (const title of [
    "You and Bowl",
    "Privacy and security",
    "Appearance",
    "Performance",
    "System",
    "Downloads",
    "About Bowl",
  ]) {
    await ui(
      '[...document.querySelectorAll(".pref-layout nav button")].find(x=>x.textContent===' +
        JSON.stringify(title) +
        ").click()",
    );
    await check(
      'document.querySelector(".pref-heading h2").textContent===' +
        JSON.stringify(title),
    );
    if(title==="Privacy and security"){
      const scroll=async()=>{await wait(350);await check('(()=>{const el=document.querySelector(".pref-layout>main");el.scrollTop=el.scrollHeight;return el.clientHeight>0&&el.scrollHeight-el.scrollTop<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1})()');};
      await scroll();w.maximize();await until(()=>w.isMaximized(),"maximize");await scroll();
      w.setFullScreen(true);await until(()=>w.isFullScreen(),"fullscreen");await scroll();
      w.setFullScreen(false);await until(()=>!w.isFullScreen(),"restore");w.unmaximize();await wait(450);
      await ui('document.querySelector(".pref-layout>main").scrollTop=0');
    }
    await shot(title==="Downloads"?"settings-downloads":title.replaceAll(" ", "-"));
  }
  const preferences=await call("getState");
  assert.equal(preferences.tabs.length,beforeSettings.tabs.length+1);
  assert.deepEqual(preferences.layout,beforeSettings.layout);
  assert.equal(preferences.tabs.find(t=>t.id===preferences.active).url,"bowl://settings/about");
  await click('[aria-label="Previous settings category"]');
  await until(async()=>(await call("getState")).tabs.some(t=>t.url==="bowl://settings/downloads"),"settings back");
  await click('[aria-label="Next settings category"]');
  await until(async()=>(await call("getState")).tabs.some(t=>t.url==="bowl://settings/about"),"settings forward");
  await assert.rejects(call("command","page scan"));
  await ok("tab close "+preferences.active);
  assert.equal((await call("getState")).active,beforeSettings.active);
  await hide();
  await wait(300);
  const server = require("node:http").createServer((req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end(
      "<title>Bowl reading list</title><style>body{font:18px system-ui;margin:10% auto;max-width:720px;color:#273248}hr{border:1px solid #eee}</style><small>LOCAL COLLECTION</small><h1>Reading list</h1><hr><p>Getting started with Bowl</p><p>Inspecting local documents</p><p>Using the System Terminal</p><section><div><div><span></span></div></div></section>",
    );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  await ok("open http://127.0.0.1:" + server.address().port);
  const panel = async (selector) => until(async()=>{
    const v=w.contentView.children.find(v=>v.webContents?.getURL().includes('toolbar=1'));
    return v?.getVisible()&&await v.webContents.executeJavaScript('!!document.querySelector('+JSON.stringify(selector)+')')&&v.webContents;
  },selector);
  const pageRect=()=>ui('document.querySelector("#viewport").getBoundingClientRect().toJSON()');
  await shot("normal");
  const page=w.contentView.children.find(v=>v.webContents?.getURL().startsWith("http://127.0.0.1:")).webContents;
  await focus();
  const finishRecording=await require("./core-record.cjs")(w,output,"core-settings","Bowl   /   Settings and floating Data   /   Isolated local example");
  await layout({action:"tool",tool:"datasets"});
  await layout({action:"mode",kind:"workspace",mode:"overlay"});
  const floating=await until(()=>w.contentView.children.find(v=>v.webContents?.getURL().includes("toolWindow=workspace"))?.webContents,"native Data overlay");
  const dataUI=code=>floating.executeJavaScript(code);
  await until(()=>dataUI('!!document.querySelector(".dataset-grid")'),"floating preparation");
  await dataUI(`(()=>{
    const d=document.querySelector('.dataset-grid');d.open=true;
    const picker=d.querySelector('input[type=file]'),files=new DataTransfer();
    files.items.add(new File(['id,name\\n0001,सई\\n0002,Sam'],'roster.csv'));
    picker.files=files.files;picker.dispatchEvent(new Event('change',{bubbles:true}));
  })()`);
  const preserved=()=>dataUI('document.querySelector(".dataset-grid").textContent.includes("2 accepted")');
  await until(preserved,"roster imported");
  await dataUI('[...document.querySelectorAll(".dataset-grid button")].find(b=>b.textContent==="Preview values").click()');
  await shot("floating-data");
  const initial=await call("getState");
  await enter("bowl://settings/appearance");
  await visible("#viewport .preferences");
  const separate=await call("getState");
  assert.notEqual(initial.active,separate.active);
  assert.deepEqual(initial.layout,separate.layout);
  assert(await preserved());
  assert(await dataUI('document.querySelector(".dataset-grid table").textContent.includes("सई")'));
  await shot("settings-with-data");
  await ok("tab close "+separate.active);
  assert.equal((await call("getState")).active,initial.active);
  assert(await preserved());
  await layout({action:"mode",kind:"workspace",mode:"floating"});
  const detached=await until(()=>BrowserWindow.getAllWindows().find(b=>b!==w&&b.webContents.getURL().includes("toolWindow=workspace")&&b.isVisible()),"detached data");
  await until(()=>detached.webContents.executeJavaScript('!!document.querySelector(".dataset-grid")'),"detached data controls");
  await until(()=>detached.webContents.executeJavaScript('document.querySelector(".dataset-grid").textContent.includes("2 accepted")'),"detached data continuity");
  await shot("detached-data",true);
  await layout({action:"mode",kind:"workspace",mode:"docked"});
  await until(()=>ui('document.querySelector(".dataset-grid")?.textContent.includes("2 accepted")'),"reattached data continuity");
  await hide();
  await layout({action:"tool",tool:"browser"});
  await focus();
  await finishRecording();
  console.log("INDEPENDENT_SETTINGS_PASS");
  const geometry=()=>page.executeJavaScript('[innerWidth,innerHeight,scrollX,scrollY]');
  await until(()=>page.executeJavaScript('!!document.querySelector("section span")'),'nested fixture');
  for(const query of ['section > div span','section > div > span','section div > span']){
    const expected=await page.executeJavaScript('document.querySelectorAll('+JSON.stringify(query)+').length');
    assert.equal((await ok('dom find '+JSON.stringify(query))).rows.length,expected,query);
  }
  const original=await geometry();
  const install=await ok("extension install zero.page-information");
  await ok(install.command);
  await ok("extension enable zero.page-information");
  await focus();
  for(const [button,content] of [['#downloads-button','.download-panel'],['#extension-menu','.extension-quick']]){
    const r=await ui('document.querySelector('+JSON.stringify(button)+').getBoundingClientRect().toJSON()');
    const b=w.getContentBounds();
    const press=()=>execFileSync('xdotool',['mousemove',String(Math.floor(b.x+r.x+r.width/2)),String(Math.floor(b.y+r.y+r.height/2)),'click','1']);
    press();
    const popup=await panel(content);
    await until(()=>popup.isFocused(),'popup focus');
    press();
    await until(()=>popup.isDestroyed(),'second click closes panel');
    await wait(250);
    assert(!w.contentView.children.some(v=>v.webContents?.getURL().includes('toolbar=1')),button);
  }
  await click("#extension-menu");
  const pin='button[title="Toolbar shortcut for this session"]';
  const pinMenu=await panel(pin);
  const pinAction=async wc=>wc.executeJavaScript('document.querySelector('+JSON.stringify(pin)+').click()').catch(()=>{});
  await pinAction(pinMenu);
  await visible(".extension-pin");
  await click(".extension-pin");
  const review=await panel(".extension-quick pre");
  assert.deepEqual(await geometry(),original);
  assert(await review.executeJavaScript('document.querySelector("pre").textContent.includes("page.read")'));
  await review.executeJavaScript('document.querySelector(".extension-quick section button").click()');
  await until(()=>review.executeJavaScript('document.body.textContent.includes("Extension completed")'),"confirmed extension");
  await focus();
  await until(()=>review.isDestroyed(),"dismiss on focus loss");
  await click("#extension-menu");await pinAction(await panel(pin));
  await check('!document.querySelector(".extension-pin")');
  stats.menuBefore=metrics();stats.popupMs=[];
  for(let i=0;i<6;i++){
    await focus();
    const t=performance.now();
    await click(i%2?"#extension-menu":"#downloads-button");
    const view=await panel(i%2?pin:".download-panel");
    stats.popupMs.push(performance.now()-t);
    assert.deepEqual(await geometry(),original);
    view.sendInputEvent({type:"keyDown",keyCode:"Escape"});
    await until(()=>view.isDestroyed(),"Escape closes toolbar");
    assert.deepEqual(await geometry(),original);
  }
  await wait(1200);
  stats.menuAfter=metrics();
  console.log("BOWL_MENU_MEASUREMENTS "+JSON.stringify({popupMs:stats.popupMs,before:stats.menuBefore,after:stats.menuAfter}));

  await focus();
  await click('[aria-label="Automation Server settings"]');
  await visible(".preferences");
  await click('[aria-label="Expand workspace"]');
  await visible("#viewport .preferences");
  for(const title of ["Output","Automation"]){
    await ui('[...document.querySelectorAll(".pref-layout nav button")].find(x=>x.textContent==='+JSON.stringify(title)+').click()');
    await check('document.querySelector(".pref-heading h2").textContent==='+JSON.stringify(title));
    await shot(title);
  }
  await shot("expanded-automation");
  await click('[aria-label="Expand workspace"]');
  await hide();
  await wait(350);

  await focus();
  await click('[aria-label="Toggle bookmark"]');
  await until(
    async () => (await call("getLibrary")).bookmarks.length,
    "bookmark",
  );
  await click(".connection");
  await shot("site");
  await click(".connection");
  await ui('window.dispatchEvent(new Event("owl-find"))');
  await visible(".find-bar");
  await shot("find");
  await click('[aria-label="Close find"]');
  const newTab = performance.now();
  await ok("tab new");
  await focus();
  stats.newTabMs = performance.now() - newTab;
  await shot("multiple");
  const address = performance.now();
  await set("#url", "127.0.0.1");
  await visible("#omnibox-suggestions");
  stats.addressMs = performance.now() - address;
  await shot("suggestions");
  for (const page of ["history", "bookmarks"]) {
    await enter("bowl://" + page);
    await visible(".collection");
    stats[page + "Ms"] = performance.now() - stats.submittedAt;
    await shot(page);
    await hide();
    await wait(300);
  }
  const beforePanel=await pageRect();
  await focus();
  await click("#downloads-button");
  const dl=await panel('.download-panel');
  assert.deepEqual(await pageRect(),beforePanel);
  assert.equal(await dl.executeJavaScript('typeof window.zero.project'),'undefined');
  await shot("downloads");
  await dl.executeJavaScript('document.querySelector(".download-panel header button").click()').catch(()=>{});
  await until(()=>dl.isDestroyed(),'close downloads popup');
  await visible(".download-panel.expanded");
  await shot("all-downloads");
  await click('[aria-label="Close downloads"]');
  await until(async()=>!(await ui('!!document.querySelector(".download-panel")')),'return to tab');
  await focus();
  await click("#extension-menu");
  const ext=await panel('.extension-quick');
  assert.deepEqual(await pageRect(),beforePanel);
  await until(()=>ext.executeJavaScript('!document.body.textContent.includes("Loading…")&&!document.body.textContent.includes("unavailable")'),'extension list');
  await shot("extensions-popup");
  await ext.executeJavaScript('document.querySelector(".extension-quick header button:nth-of-type(2)").click()').catch(()=>{});
  await visible('[aria-label="Developer mode"]:checked');
  await shot("extension-studio");
  for (const id of ["browser", "workflows", "extensions", "security"]) {
    const opened = performance.now();
    await tool(id);
    stats[id + "DispatchMs"] = performance.now() - opened;
    await shot(id);
  }
  await hide();
  await wait(250);
  await focus();
  const { Menu } = require("electron");
  const popup = Menu.prototype.popup;
  const menuStart = performance.now();
  Menu.prototype.popup = function (...args) {
    Menu.prototype.popup = popup;
    this.once("menu-will-show", () => {
      stats.menuWillShowMs = performance.now() - menuStart;
    });
    return popup.apply(this, args);
  };
  await click("#browser-menu");
  await shot("menu", true);
  execFileSync("xdotool", ["key", "Escape"]);
  await wait(300);
  await focus();
  await ui(
    'document.querySelector(".tab.selected").dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,clientX:180,clientY:24}))',
  );
  await shot("tab-menu", true);
  execFileSync("xdotool", ["key", "Escape"]);
  await wait(250);
  const port = server.address().port;
  server.close();
  server.closeAllConnections();
  await call("command", "open http://127.0.0.1:" + port + "/offline");
  await visible(".load-error");
  await shot("error");
  await focus();
  await ok("tab private");
  await visible(".tab-strip[data-private]");
  await shot("private");
  const privateId=(await call("getState")).active;
  stats.switches = [];
  for (let i = 0; i < 10; i++) {
    const t = performance.now();
    await ok("tab switch " + (i%2?privateId:initial.active));
    stats.switches.push(performance.now() - t);
  }
  await wait(1200);
  delete stats.submittedAt;
  stats.after = metrics();
  fs.writeFileSync(path.join(output, "probe.json"), JSON.stringify(stats));
  console.log("BOWL_UI_MEASUREMENTS "+JSON.stringify(stats));
  console.log("UI_PASS", stats);
  app.exit(0);
}
main().catch((e) => {
  console.error(e);
  try {
    execFileSync("scrot", ["-o", path.join(output, "failure.png")]);
  } catch {}
  app.exit(1);
});
