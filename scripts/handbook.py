"""Build static files with Python 3.10+ and Pandoc. No deployment or network."""
import html, json, os, re, shutil, subprocess, sys
from pathlib import Path

browser = Path(__file__).resolve().parents[1]
dest = Path(sys.argv[1]).resolve()
dest.mkdir(parents=True, exist_ok=False)
roots = {"Browser": browser}
if len(sys.argv)>2:
    roots["SDK"] = Path(sys.argv[2]).resolve()
slugs = {"Browser":"zero-brouser", "SDK":"0xOwl-SDK"}
branches = {"Browser":"public-alpha-release", "SDK":"public-alpha-sdk"}
pages = []
def register(group, names):
    for name in names:
        path = roots[group]/"docs"/(name+".md")
        title = next(line[2:] for line in path.read_text().splitlines() if line.startswith("# "))
        pages.append((group,path,"index.html" if not pages else group.lower()+"-"+path.stem+".html",html.escape(title)))
register("Browser", ["alpha/"+x for x in "start install privacy tools tutorials extensions".split()]+["keyboard-shortcuts","settings","reference/terminal-commands","workflow-node-reference","extension-manifest","alpha/notes","alpha/release"])
if "SDK" in roots:
    register("SDK", ["alpha/connect","alpha/examples","api","alpha/python","alpha/javascript","alpha/typescript","event-lifecycle","diagnostics","alpha/notes"])
offline = {p:url for _,p,url,_ in pages}
assert len(set(offline.values()))==len(pages)
static = browser/"handbook"
for name in ["style.css","reader.js"]:
    shutil.copy(static/name,dest/name)
shutil.copy(browser/"docs/branding/bowl-symbol.svg",dest/"bowl.svg")
index = []
def link(m):
    kind,href = m.groups()
    if href.startswith(("#","https://","http://","mailto:")):
        return m.group()
    location,sep,anchor = href.partition("#")
    target=(path.parent/location).resolve()
    relative=target.relative_to(roots[group]).as_posix()
    if not target.exists():
        raise FileNotFoundError(relative)
    if kind=="src":
        assert target.suffix in (".png",".svg",".webp")
        shutil.copy(target,dest/target.name)
        return 'src="'+target.name+'"'
    return 'href="'+offline.get(target,github+"/blob/"+branch+"/"+relative)+sep+anchor+'"'
for i,(group,path,url,title) in enumerate(pages):
    branch="phase-21/"+branches[group]
    github="https://github.com/0xBokare/"+slugs[group]
    rel=path.relative_to(roots[group]).as_posix()
    edit=github+"/edit/"+branch+"/"+rel
    date=subprocess.check_output(["git","log","-1","--format=%cs","--",rel],cwd=roots[group],text=True).strip()
    body=subprocess.check_output(["pandoc","-f","gfm-raw_html","-t","html5","--wrap=none","--highlight-style=pygments",str(path)],text=True)
    body=re.sub(r'(href|src)="([^"]+)"',link,body)
    toc=""
    for ident,caption in re.findall(r'<h2 id="([^"]+)">(.*?)</h2>',body):
        toc+=f'<a href="#{ident}">{caption}</a>'
    nav=""
    for section in roots:
        nav+=f"<strong>{section}</strong>"
        for g,_,u,t in pages:
            if g==section:
                current=' aria-current="page"' if u==url else ''
                nav+=f'<a href="{u}"{current}>{t}</a>'
    footer="".join(f'<a href="{pages[j][2]}">{label} {pages[j][3]}</a>' for j,label in [(i-1,"←"),(i+1,"Next ·")] if 0<=j<len(pages))
    index.append([group+" / "+html.unescape(title),url,re.sub(r"\s+"," ",html.unescape(re.sub("<[^>]+>"," ",body))).lower()])
    sdk='<a href="sdk-connect.html">SDK</a>' if "SDK" in roots else '<a href="https://github.com/0xBokare/Bowl-SDK/tree/phase-21/public-alpha-sdk">SDK</a>'
    updated=" · Updated "+date if date else ""
    (dest/url).write_text(f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · Bowl</title><link rel="stylesheet" href="style.css"><script defer src="search.js"></script><script defer src="reader.js"></script>
<body><a href="#read" class="skip">Skip to article</a>
<header><a href="index.html"><img src="bowl.svg" width="30" alt=""> Bowl</a><a href="index.html">Browser</a>{sdk}<button id="theme">Theme</button><button id="menu" aria-expanded="false" aria-controls="topics">Topics</button></header>
<div class="grid"><nav id="topics" aria-label="Handbook">{nav}</nav><main>
<div class="finder"><input id="query" type="search" placeholder="Search the handbook   /" aria-label="Search the handbook"><div id="hits" aria-live="polite"></div></div>
<article id="read" tabindex="-1"><small>Handbook / {group} · 0.1.0-alpha.1{updated}</small>{body}</article>
<a href="{edit}">Edit on GitHub ↗</a><footer>{footer}</footer></main>
<aside><strong>On this page</strong>{toc}</aside></div></body></html>""")
(dest/"search.js").write_text("const records="+json.dumps(index)+";")
(dest/".nojekyll").touch()
print("Handbook pages",len(index))

