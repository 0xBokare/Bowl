"""One-time reviewed rebrand preparation. Emits only modified tracked text + generated SVGs.
Compatibility identifiers and historical records are intentionally not blanket-replaced."""
import subprocess, re, json
from pathlib import Path
import sys
group=sys.argv[1]
source=[
"src/core/security/analysis.cjs","src/index.html","src/main.cjs","src/main/automation/adapter.cjs",
"src/main/browser/browser-menu.cjs","src/main/browser/downloads.cjs","src/main/browser/layout.cjs",
"src/main/browser/printing.cjs","src/main/extensions/manager.cjs","src/main/ipc/script-library.cjs",
"src/main/ipc/workflow-library.cjs","src/main/local/ipc.cjs","src/main/local/project.cjs",
"src/main/onboarding-demo.cjs","src/main/permissions/authorization.cjs","src/renderer/browser/BrowserBar.tsx",
"src/renderer/help/HelpPanel.tsx","src/renderer/index.html","src/renderer/layouts/App.tsx",
"src/renderer/network/NetworkPanel.tsx","src/renderer/project/ProjectPanel.tsx","src/renderer/security/SecurityPanel.tsx",
"src/renderer/terminal/TerminalPanel.tsx","src/renderer/terminal/TerminalWorkspace.tsx","src/renderer/automation/AutomationPanel.tsx",
"demo/print-acceptance.html"]
tests=["tests/browser-extended.cjs","tests/browser-native.cjs","tests/desktop.cjs","tests/fixtures/automation.html","tests/geolocation-api-probe.cjs","tests/media-api-probe.cjs","tests/native-drag-source.py","tests/packaged-smoke.sh","tests/pdf-controls.cjs","tests/phase12-desktop.cjs","tests/phase12-packaged-smoke.sh","tests/phase13-desktop.cjs","tests/phase13-packaged.py","tests/phase8-desktop.cjs","tests/print-output-probe.cjs","tests/profile-probe.cjs","tests/reference-clients/python.py"]
docs=set(["README.md","CONTRIBUTING.md","SECURITY.md","ROADMAP.md","docs/README.md","docs/architecture.md","docs/installation.md","docs/getting-started.md","docs/browser-interface.md","docs/native-terminal.md","docs/terminal-reference.md","docs/terminal-profiles.md","docs/project-workspace.md","docs/workspace-trust.md","docs/code-editor.md","docs/troubleshooting.md","docs/ui-design-system.md","docs/sdk-roadmap.md","docs/sdk-handoff-phase14.md","docs/automation-api.md","docs/automation-authentication.md","docs/automation-errors.md","docs/automation-events.md","docs/automation-permissions.md","docs/automation-protocol.md","docs/automation-server.md","docs/automation-testing.md","docs/automation-threat-model.md","docs/extension-development.md","docs/extension-sdk.md","docs/extension-manager.md","docs/extension-security.md","docs/security-workspace.md","docs/script-editor.md","docs/scripting-api.md","docs/workflow-engine.md","docs/network-inspector.md","protocol/specification.md","protocol/method-matrix.md","protocol/event-registry.md"])
tracked=subprocess.check_output(["git","ls-files","-z"]).decode().split("\0")
docs.update(f for f in tracked if f.endswith(".md") and f.startswith(("docs/getting-started/","docs/user-guide/","docs/developer-guide/","docs/reference/","docs/security/")) and not f.endswith("security-review.md"))
changed=set()
def edit(f, transform):
    p=Path(f)
    s=p.read_text()
    t=transform(s)
    if t!=s:
        p.write_text(t)
        changed.add(f)
def visible(s):
    return s.replace("0xOwl","Bowl").replace("0xO >","bowl >")
def doc(s):
    # Protect exact repository URLs, historical artifact filenames and license IDs.
    keep=[]
    def save(m):
        keep.append(m.group())
        return "@@BOWL_KEEP_"+str(len(keep)-1)+"@@"
    s=re.sub(r"https?://[^\s<>()\]]+|(?:0xOwl|Zero-Brouser)-[0-9][^\s<>()\]]*\.AppImage|LICENSE\.0xOwl|SPDXRef-0xOwl-[A-Za-z]+",save,s)
    s=s.replace("0xOwl-SDK","Bowl SDK").replace("0xOwl SDK","Bowl SDK").replace("0xOwl Terminal","Bowl Console").replace("0xOwl","Bowl").replace("0xO >","bowl >")
    for i,v in enumerate(keep): s=s.replace("@@BOWL_KEEP_"+str(i)+"@@",v)
    return s
if group=="source":
    for f in source:
        def transform(s):
            s=visible(s)
            # A detached window can contain either console or real terminal; retain generic Terminal title there.
            if f!="src/main/browser/layout.cjs": s=s.replace("Bowl Terminal","Bowl Console")
            if f=="src/renderer/terminal/TerminalPanel.tsx":
                s=s.replace("Type 'help' to discover commands.","Bowl Console — type 'help' to discover commands.")
            if f=="src/renderer/automation/AutomationPanel.tsx":
                s=s.replace('aria-label="Automation Server"><h2>Automation Server','aria-label="Automation Server"><h2>Bowl Automation Server').replace("reference client’s private prompt","SDK or reference client’s private prompt")
            if f=="src/renderer/help/HelpPanel.tsx":
                s=s.replace("Browse normally, inspect the active page,","A browser with a built-in terminal. Browse normally, inspect the active page,")
            if f in ["src/main.cjs","src/main/ipc/script-library.cjs","src/main/ipc/workflow-library.cjs"]:
                s=re.sub(r"0xowl-(data|network|security|script|workflow)",r"bowl-\1",s)
            return s
        edit(f,transform)
    # Correct current console naming without altering internal mode keys and host shell output.
    edit("src/ui.js",lambda s:s.replace("0xO >","bowl >").replace("0xOwl Terminal","Bowl Console"))
elif group=="tests":
    for f in tests: edit(f,visible)
    edit("tests/phase9-profile-probe.cjs",lambda s:s.replace("?'0xBrowser':'0xOwl'","?'0xBrowser':path.basename(root)==='phase9-approved'?'0xOwl':'Bowl'"))
    edit("tests/phase9-profile-upgrade.sh",lambda s:s.replace('launch_default "$root" "0xOwl"','launch_default "$root" "Bowl"'))
    edit("tests/packaged-default-profile.sh",lambda s:s.replace('"0xOwl"','"Bowl"'))
    edit("tests/release-inventory.test.cjs",lambda s:s.replace("filename='0xOwl-","filename='Bowl-").replace("productName:'0xOwl',version","productName:'Bowl',version"))
    edit("scripts/docs-check.cjs",lambda s:s.replace("/^0xO > (.+)$/gm","/^(?:bowl >|0xO >) (.+)$/gm"))
    edit(".github/workflows/ci.yml",lambda s:s.replace("0xowl-$size.png","bowl-$size.png").replace("name: 0xowl-linux","name: bowl-linux").replace("16 32 48 64 128 256 512","16 24 32 48 64 128 256 512"))
    edit(".github/workflows/phase12-native.yml",lambda s:s.replace("phase-13/browser-automation-protocol]","phase-13/browser-automation-protocol, phase-14.1/bowl-rebranding]"))
    edit(".github/workflows/phase13-automation.yml",lambda s:s.replace("[phase-13/browser-automation-protocol]","[phase-13/browser-automation-protocol, phase-14.1/bowl-rebranding]").replace("[phase-12/native-terminal-project-workspace]","[phase-12/native-terminal-project-workspace, phase-13/browser-automation-protocol]"))
elif group=="docs":
    for f in sorted(docs): edit(f,doc)
    edit("README.md",lambda s:s.replace("alt=\"Bowl approved owl mark and wordmark\"","alt=\"Bowl symbol and wordmark\"").replace("Bowl is a terminal-first programmable Chromium browser","**A browser with a built-in terminal.** Bowl is a programmable Chromium browser").replace(" (not implemented).",". The independent SDK has hosted integration qualification; see its rebranding branch.").replace("These are genuine Phase 11 native X11 captures","These are historical pre-Bowl Phase 11 native X11 captures").replace("![Bowl Graphite developer layout","![Historical 0xOwl Graphite developer layout"))
    # Old handoff is historical: restore original record, add a new note instead.
    f="docs/sdk-handoff-phase14.md";Path(f).write_bytes(subprocess.check_output(["git","show","HEAD:"+f])+b"\n## Phase 14.1 follow-up\n\nThis is the historical Phase 14 handoff. Bowl SDK now exists in the separate repository; the rebrand keeps the v1 wire contract unchanged and pins the exact rebranded revision after regeneration.\n");changed.add(f)
    edit("docs/rebranding-migration.md",lambda s:s+"\n## Phase 14.1 — Bowl\n\nBowl changes runtime display name only. Source productName zero-brouser, staged productName Zero Brouser, npm bootstrap name 0xowl, executable and desktop file identifier, profile paths, storage names and IPC namespaces are retained. No copy, delete, credential migration or new authority. Current synthetic upgrade probes retain earlier expected brand names and explicitly check Bowl for the current checkout. Physical profile upgrade remains to be tested with an offline backup.\n")
elif group=="vectors":
    subprocess.run(["node","scripts/icon.cjs","--vectors"],check=True)
    changed.update(f for f in ["src/renderer/assets/icon.svg",*map(str,Path("docs/branding").glob("*.svg"))])
else: raise SystemExit("Unknown group")
for f in sorted(changed):
    s=Path(f).read_text()
    for i in range(0,len(s),1500):
        print("BOWL_FILE "+json.dumps(dict(f=f,i=i,s=s[i:i+1500]),ensure_ascii=True))
print("BOWL_FILES "+json.dumps(sorted(changed)))
