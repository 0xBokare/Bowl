"""Calculate a synthetic result and verify the active public origin."""
from urllib.parse import urlsplit
from bowl_sdk import Browser

with Browser.current(capabilities=["metadata", "dom"]) as browser:
    page = browser.authorized_tab()
    host = urlsplit(page.origin()).hostname
    if host not in {"www.python.org", "playwright.dev"} or not page.title().strip():
        raise ValueError("Unexpected page")
    if not page.dom_find("a")["rows"]:
        raise ValueError("No live links found")
    print(f"{host} {sum([75, 85, 80]) // 3}")
