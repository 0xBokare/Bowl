"""Run inside an extracted Bowl testing kit. No package installs or profile changes."""
import argparse
import http.server
import json
import os
import platform
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import threading


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check-only", action="store_true")
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    os.chdir(root)
    os.umask(0o077)
    if platform.system() != "Linux" or platform.machine() != "x86_64":
        raise SystemExit("Use Linux x86_64")
    subprocess.run(["sha256sum", "--check", "--quiet", "SHA256SUMS"], check=True)
    revisions = dict(line.split() for line in Path("REVISIONS").read_text().splitlines())
    if revisions["Browser"] != json.loads(Path("sdk/pin.json").read_text())["browserRevision"]:
        raise SystemExit("Mismatched browser and SDK")
    print("Verified", revisions)
    with tempfile.TemporaryDirectory() as work:
        raw = subprocess.check_output([sys.executable, "-I", "bin/large_records.py", "--data",
            "examples/registration/hundred.csv", "--unique", "roll_number", "--sort", "roll_number",
            "--out", work], text=True)
        result = json.loads(raw)
        output = Path(work, result["folder"], "part-00000001.jsonl")
        ids = [json.loads(line)["roll_number"] for line in output.read_text().splitlines()]
        if ids != [f"R{i:03}" for i in range(1, 101)]:
            raise SystemExit("Unexpected local roster")
    print("PASS · checksums, pin and 100 local records")
    if args.check_only:
        return
    if os.geteuid() == 0 or not (os.getenv("DISPLAY") or os.getenv("WAYLAND_DISPLAY")):
        raise SystemExit("Use a non-root desktop session")
    if int(subprocess.check_output(["node", "-p", "process.versions.node.split('.')[0]"])) < 22:
        raise SystemExit("Node 22 or newer is required")
    visited = threading.Event()
    html = Path("examples/registration/site/index.html").read_bytes()

    class Practice(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path != "/" or self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(html)))
            self.end_headers()
            self.wfile.write(html)
            visited.set()

    profile = "accept-" + secrets.token_hex(5)
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Practice) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            print("Practice profile", profile, "· open docs/physical-core.md for manual checks. Close Bowl to finish.", flush=True)
            subprocess.run(["bin/bowl", "--profile", profile, "open", f"http://127.0.0.1:{server.server_port}/"],
                           env=dict(os.environ, BOWL_APPIMAGE=str(root / "Bowl.AppImage")), check=True)
        finally:
            server.shutdown()
            thread.join()
    if not visited.is_set():
        raise SystemExit("No practice page request observed")
    print("PASS · practice page requested and process exited cleanly. Verify form behavior manually.")


if __name__ == "__main__":
    main()
