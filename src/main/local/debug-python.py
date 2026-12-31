"""Launched only for an explicitly reviewed local debug run."""
import json
import os
import runpy
import sys

sys.argv.pop(0)
entry = os.path.abspath(sys.argv[0])
project = os.path.dirname(entry) + os.sep
sys.path[0] = os.path.dirname(entry)
points = set(json.loads(os.environ.pop("BOWL_BREAKPOINTS")))
pipe = os.fdopen(6, "r+b", buffering=0)
mode, origin = "resume", None
kinds = {str: "string", bool: "boolean", int: "number", float: "number",
         list: "array", tuple: "array", type(None): "null"}


def trace(frame, event, arg):
    global mode, origin
    file = frame.f_code.co_filename
    if not file.startswith(project) or "/site-packages/" in file:
        return None
    if event != "line":
        return trace
    hit = file == entry and frame.f_lineno in points
    if not hit and mode != "into":
        if mode == "resume":
            return trace
        if mode == "over" and frame is origin:
            pass
        else:
            caller = frame
            while caller:
                if caller is origin:
                    return trace
                caller = caller.f_back
    names = []
    for name, value in frame.f_locals.items():
        if (isinstance(name, str) and name.isascii() and name.isidentifier()
                and len(name) <= 31 and not name.startswith("__")):
            names.append(name + ":" + kinds.get(type(value), "object"))
        if len(names) >= 16:
            break
    pipe.write(json.dumps(dict(line=frame.f_lineno, types=names, entry=file == entry)).encode() + b"\n")
    mode = pipe.readline(24).decode().strip()
    if mode not in ("resume", "into", "out", "over"):
        raise RuntimeError("Script debugger disconnected")
    origin = None if mode == "resume" else frame
    return trace


sys.settrace(trace)
try:
    runpy.run_path(entry, run_name="__main__")
finally:
    sys.settrace(None)
    pipe.close()
