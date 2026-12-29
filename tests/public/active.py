"""Calculate a synthetic result and verify the active public origin."""
from urllib.parse import urlsplit
from bowl_sdk import Browser

with Browser.current() as browser:
    page = browser.authorized_tab()
    host = urlsplit(page.origin()).hostname
    if host not in {"www.python.org", "playwright.dev"} or not page.title().strip():
        raise ValueError("Unexpected page")
    print(f"{host} {sum([75, 85, 80]) // 3}")
