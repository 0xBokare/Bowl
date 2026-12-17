#!/usr/bin/env python3
"""Internal 0xOwl protocol fixture, not a released SDK."""
import argparse
import getpass
import json
import re
import socket
import sys
import uuid

MAX = 262144

class RemoteError(Exception):
    def __init__(self, code):
        super().__init__(code)
        self.code = code

class Client:
    def __init__(self, path, instance):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.settimeout(65)
        self.sock.connect(path)
        self.stream = self.sock.makefile("rb")
        self.instance = instance
        self.session = None
        self.token = None
        self.events = []

    def exchange(self, message):
        self.sock.sendall((json.dumps(message, separators=(",", ":")) + "\n").encode())
        while True:
            line = self.stream.readline(MAX + 1)
            if not line or len(line) > MAX or not line.endswith(b"\n"):
                raise RemoteError("CONNECTION_CLOSED")
            try:
                value = json.loads(line)
            except (ValueError, UnicodeError):
                raise RemoteError("INVALID_RESPONSE") from None
            if not isinstance(value, dict) or value.get("version") != 1:
                raise RemoteError("INVALID_RESPONSE")
            if isinstance(value.get("event"), str):
                if not isinstance(value.get("sequence"), int):
                    raise RemoteError("INVALID_RESPONSE")
                self.events.append(value)
                self.events = self.events[-100:]
                continue
            if value.get("id") != message["id"] or ("result" in value) == ("error" in value):
                raise RemoteError("INVALID_RESPONSE")
            if "error" in value:
                raise RemoteError(value["error"].get("code", "INVALID_RESPONSE"))
            return value["result"]

    def connect(self, pair, label, capabilities):
        result = self.exchange({"version": 1, "id": str(uuid.uuid4()), "method": "session.connect",
                                "params": {"instance": self.instance, "pair": pair, "label": label, "capabilities": capabilities}})
        if result.get("instance") != self.instance or not isinstance(result.get("session"), str) or not re.fullmatch(r"[a-f0-9]{64}", result.get("token", "")):
            raise RemoteError("INVALID_RESPONSE")
        self.session, self.token = result["session"], result["token"]
        return result["target"]

    def request(self, method, params=None):
        if not self.session:
            raise RemoteError("AUTHENTICATION_REQUIRED")
        return self.exchange({"version": 1, "id": str(uuid.uuid4()), "instance": self.instance,
                              "session": self.session, "token": self.token, "method": method,
                              "params": {} if params is None else params})

    def close(self):
        try:
            if self.session:
                self.request("session.disconnect")
        except (RemoteError, OSError):
            pass
        finally:
            self.stream.close()
            self.sock.close()
            self.token = None

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

def main():
    parser = argparse.ArgumentParser(description="Internal 0xOwl qualification fixture")
    parser.add_argument("socket")
    parser.add_argument("instance")
    parser.add_argument("--fixture", action="store_true")
    args = parser.parse_args()
    pair = getpass.getpass("One-use pairing code (hidden): ") if sys.stdin.isatty() else sys.stdin.readline().strip()
    if not re.fullmatch(r"[a-f0-9]{64}", pair):
        raise RemoteError("AUTHENTICATION_FAILED")
    with Client(args.socket, args.instance) as client:
        caps = ["metadata", "discover", "extract", "interact", "events"] if args.fixture else ["metadata"]
        target = client.connect(pair, "Internal Python fixture", caps)
        pair = None
        print("PYTHON_TITLE", json.dumps(client.request("page.title")), flush=True)
        if args.fixture:
            if not re.fullmatch(r"http://127\.0\.0\.1:\d+", target["origin"]):
                raise RemoteError("TARGET_NOT_AUTHORIZED")
            client.request("events.subscribe")
            scan = client.request("page.scan", {"limit": 50})
            print("PYTHON_DISCOVERY", len(scan["elements"]), flush=True)
            field = next(e for e in scan["elements"] if e["name"] == "Search fixture" and e["role"] == "textbox")
            button = next(e for e in scan["elements"] if e["name"] == "Run fixture" and e["role"] == "button")
            for value in ("one", "two"):
                client.request("element.fill", {"ref": field["ref"], "value": value})
                client.request("element.click", {"ref": button["ref"]})
                client.request("wait.text", {"text": "Result " + value, "timeoutMs": 3000})
            table = client.request("data.extractTable")
            print("PYTHON_TABLE", json.dumps(table), flush=True)
            if "two" not in json.dumps(table):
                raise RemoteError("FIXTURE_RESULT_MISSING")
            print("PYTHON_FIXTURE_PASS", flush=True)
        print("PYTHON_CLIENT_PASS", flush=True)

if __name__ == "__main__":
    try:
        main()
    except (RemoteError, OSError, ValueError, StopIteration) as exc:
        print("PYTHON_CLIENT_ERROR", getattr(exc, "code", "FAILED"), file=sys.stderr)
        sys.exit(1)
