#!/usr/bin/env bash
# Test the actual packaged executable, not the development Electron entry point.
set -euo pipefail
binary="$1"
test -x "$binary"
profile=$(mktemp -d)
mkdir -p test-diagnostics
openbox > /tmp/zero-packaged-openbox.log 2>&1 &
wm=$!
pid=""
cleanup() {
  if [ -n "$pid" ]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
  kill "$wm" 2>/dev/null || true
  rm -rf "$profile"
}
trap cleanup EXIT
for i in $(seq 1 50); do if wmctrl -m >/dev/null 2>&1; then break; fi; sleep 0.1; done
wmctrl -m
"$binary" --user-data-dir="$profile" > test-diagnostics/packaged-launch.log 2>&1 &
pid=$!
for i in $(seq 1 100); do
  kill -0 "$pid"
  if wmctrl -l | grep -Fq 'Zero Brouser'; then
    if tr '\0' '\n' < "/proc/$pid/cmdline" | grep -Fxq -- '--no-sandbox'; then
      echo 'Packaged browser launched without sandbox'; exit 1
    fi
    echo 'Packaged Zero Brouser window observed'
    exit 0
  fi
  sleep 0.1
done
cat test-diagnostics/packaged-launch.log
echo 'Packaged window not observed'
exit 1
