"""Explicit cooperative breakpoints. Only names and types go to Output."""
import json
import os
import sys


def checkpoint(**variables):
    if os.environ.get("BOWL_CHECKPOINT") != "1":
        raise RuntimeError("Use Run File in Bowl")
    kinds = {bool: "boolean", int: "number", float: "number", str: "string",
             list: "array", tuple: "array", type(None): "null"}
    types = [name + ":" + kinds.get(type(value), "object") for name, value in variables.items()]
    point = {"line": sys._getframe(1).f_lineno, "types": types}
    with os.fdopen(5, "r+b", buffering=0, closefd=False) as channel:
        channel.write(json.dumps(point).encode() + b"\n")
        if channel.readline(32) != b"continue\n":
            raise RuntimeError("Checkpoint cancelled")


if __name__ == "__main__":
    scores = [75, 81]
    checkpoint(scores=scores)
    print("Average", sum(scores) / len(scores))
