"""Synthetic input on Selenium's public test fixture. Never submit."""
import sys,time
from bowl_sdk import Browser
with Browser.connect(sys.argv[1],sys.argv[2],label="Selenium fixture QA",
        capabilities=["metadata","discover","interact"],
        credential_provider=lambda:sys.stdin.readline(66).strip()) as b:
    p=b.authorized_tab()
    assert p.origin()=="https://www.selenium.dev" and p.title()=="Web form"
    time.sleep(3)
    for name,action,arg in [("Text input","focus",None),("Text input","hover",None),
                            ("Text input","fill","Bowl synthetic 42"),("Text input","clear",None),
                            ("Default checkbox","check",None),("Default checkbox","uncheck",None),
                            ("Dropdown (select)","select","Two")]:
        try:
            p.scan()
            field=p.find_one(name)
            print("REQUEST",action,flush=True)
            if arg is None: getattr(field,action)()
            else: getattr(field,action)(arg)
            print("RESULT",action,"PASS",flush=True)
        except Exception as err:
            print("RESULT",action,getattr(err,"code",type(err).__name__),flush=True)
        time.sleep(2.2)
