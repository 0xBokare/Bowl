"use strict";
const http = require("node:http");
const page = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Bowl diagnostics lab</title>
<link rel="stylesheet" href="/demo.css"><script defer src="/demo.js"></script>
<main><h1>Local diagnostics lab</h1><p>All data is synthetic. Open Diagnostics and choose Observe before generating events.</p>
<div id="shift"></div><img src="/square.svg" alt="Blue square" width="24" height="24">
<button id="run">Generate requests and warnings</button>
<button id="render">Render a slow sample</button> <button id="error">Raise test exception</button>
<p><label>Labelled input <input></label> <input></p>
<output id="result"></output><p><a href="/report-only">Report-only policy</a> · <a href="/">Enforced policy</a></p></main></html>`;
const js = `
document.querySelector('#run').onclick=async()=>{
 console.warn('Synthetic layout warning');
 sessionStorage.setItem('sample','synthetic');localStorage.setItem('sample','synthetic');
 setTimeout(()=>document.querySelector('#shift').textContent='Delayed content moved the controls.',240);
 const replies=await Promise.all(['/ok','/redirect','/missing','/failure','/slow','/square.svg'].map(async path=>(await fetch(path)).status));
 document.querySelector('#result').textContent=replies.join(' · ');
};
document.querySelector('#render').onclick=()=>{
 const fragment=document.createDocumentFragment();
 for(let i=0;i<400;i++){
  const row=document.createElement('div');
  row.textContent='Generated item '+(i+1);fragment.append(row);
 }
 document.querySelector('#result').replaceChildren(fragment);
 setTimeout(()=>document.querySelector('#shift').textContent='Larger delayed sample. '.repeat(30),800);
};
document.querySelector('#error').onclick=()=>{throw Error('Synthetic exception')};
`;
function create() {
  return http.createServer((req, res) => {
    if (!/^127\.0\.0\.1(:\d+)?$/.test(req.headers.host || "")) {
      res.writeHead(403);
      return res.end();
    }
    const route = req.url;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    function send(status, type, body) {
      res.writeHead(status, { "Content-Type": type });
      res.end(body);
    }
    switch (route) {
      case "/":
      case "/report-only":
        res.setHeader(
          "Content-Security-Policy" + (route === "/" ? "" : "-Report-Only"),
          "default-src 'self'; object-src 'none'; base-uri 'none'",
        );
        res.setHeader("Set-Cookie", [
          "lab=synthetic; HttpOnly; SameSite=Strict; Path=/",
          "sample=fixture; Max-Age=300; SameSite=Lax; Path=/",
        ]);
        return send(200, "text/html; charset=utf-8", page);
      case "/demo.css":
        return send(
          200,
          "text/css",
          "body{font:17px system-ui;margin:6% auto;max-width:48rem;color-scheme:light dark}button,input{padding:.6em;margin:.3em}img{vertical-align:middle}",
        );
      case "/demo.js":
        return send(200, "text/javascript", js);
      case "/square.svg":
        res.setHeader("Cache-Control", "public, max-age=120");
        return send(
          200,
          "image/svg+xml",
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="#467ed3"/></svg>',
        );
      case "/redirect":
        res.writeHead(302, { Location: "/ok" });
        return res.end();
      case "/ok":
        return send(200, "text/plain", "Ready");
      case "/slow":
        return setTimeout(() => send(200, "text/plain", "Delayed"), 500);
      case "/failure":
        return send(500, "text/plain", "Controlled error");
      default:
        return send(404, "text/plain", "Missing");
    }
  });
}
module.exports = create;
if (require.main === module)
  create().listen(8766, "127.0.0.1", () =>
    console.log("http://127.0.0.1:8766/"),
  );
