"""Read-only smoke test in a fresh, explicitly paired test instance."""
import sys, time
from bowl_sdk import Browser
with Browser.connect(sys.argv[1], sys.argv[2], label="Python website QA",
        capabilities=["metadata","discover","dom","styles","accessibility","events"],
        credential_provider=lambda:sys.stdin.readline(66).strip()) as b:
    p=b.authorized_tab()
    assert p.origin()=="https://example.com"
    assert p.title()=="Example Domain"
    b.subscribe()
    assert p.dom_support()["version"]==1
    node=p.dom_find("h1")["rows"][0]
    assert node["tag"]=="h1"
    assert p.dom("style",ref=node["ref"])["details"]
    assert p.dom("accessibility",ref=node["ref"])["details"]
    assert len(p.scan().elements)>0
    assert b.workflow_support()["version"]==2
    time.sleep(.4)
print("LIVE_READER_OK")
