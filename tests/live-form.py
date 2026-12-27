"""Synthetic input on Selenium's public test fixture. Never submit."""
import sys,time
from bowl_sdk import Browser
with Browser.connect(sys.argv[1],sys.argv[2],label="Selenium fixture QA",
        capabilities=["metadata","discover","interact"],
        credential_provider=lambda:sys.stdin.readline(66).strip()) as b:
    p=b.authorized_tab()
    assert p.origin()=="https://www.selenium.dev" and p.title()=="Web form"
    time.sleep(3)
    def step(name, action, value=None):
        p.scan()
        field = p.find_one(name)
        print("REQUEST", action, flush=True)
        if value is None:
            getattr(field, action)()
        else:
            getattr(field, action)(value)
        print("RESULT", action, "PASS", flush=True)
        time.sleep(1.65)

    for record in ["Bowl 01", "Bowl 02", "Bowl 03"]:
        step("Text input", "fill", record)
        step("Text input", "clear")
    step("Text input", "fill", "Ready")
    step("Default checkbox", "check")
    step("Default checkbox", "uncheck")
    for option in ["One", "Two", "Three"]:
        step("Dropdown (select)", "select", option)
