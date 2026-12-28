#!/usr/bin/env bash
# Exercise the extracted AppImage's actual UI using X11, without debugging ports or privileged test APIs.
set -euo pipefail
binary="$1"
label="${2:-phase12-packaged}"
test -x "$binary"
profile=$(mktemp -d)
mkdir -p test-diagnostics
log="test-diagnostics/$label.log"
openbox >/tmp/owl-phase12-packaged-wm.log 2>&1 &
wm=$!
pid=""
cleanup() {
  if [ -n "$pid" ]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
  kill "$wm" 2>/dev/null || true
  rm -rf "$profile"
}
trap cleanup EXIT
for i in $(seq 1 50); do if wmctrl -m >/dev/null 2>&1; then break; fi; sleep .1; done
wmctrl -m
"$binary" --user-data-dir="$profile" > "$log" 2>&1 &
pid=$!
window=""
for i in $(seq 1 150); do
  kill -0 "$pid"
  window=$(wmctrl -lp | awk -v pid="$pid" '$3 == pid && /Bowl/ {print $1; exit}')
  [ -z "$window" ] || break
  sleep .1
done
test -n "$window"
if tr '\0' '\n' < "/proc/$pid/cmdline" | grep -Fxq -- '--no-sandbox'; then exit 1; fi
wmctrl -ir "$window" -e 0,30,30,1366,900
wmctrl -ia "$window"
sleep 2
# Output is initially hidden in a fresh profile. Use the ordinary chrome shortcut.
xdotool key ctrl+l ctrl+grave
sleep 2
geometry=$(xdotool getwindowgeometry --shell "$window")
width=$(sed -n 's/^WIDTH=//p' <<<"$geometry")
height=$(sed -n 's/^HEIGHT=//p' <<<"$geometry")
test "$width" -ge 1200
test "$height" -ge 800
scrot -o "test-diagnostics/$label-output.png"
# Focus read-only output and copy its helper text using real X11 keys.
xdotool mousemove --window "$window" 100 "$((height-95))" click 1
xdotool key ctrl+a ctrl+c
sleep .4
xclip -selection clipboard -o | grep -F 'Run a saved Python or JavaScript file from Project.'
marker="$profile/forbidden-shell-proof.txt"
xdotool type --delay 10 --clearmodifiers "touch '$marker'"
xdotool key Return
sleep .5
test ! -e "$marker"
xdotool key ctrl+a ctrl+c
sleep .4
xclip -selection clipboard -o | grep -F 'Run a saved Python or JavaScript file from Project.'
scrot -o "test-diagnostics/$label-readonly.png"
wmctrl -ic "$window"
for i in $(seq 1 150); do
  if ! kill -0 "$pid" 2>/dev/null; then
    wait "$pid"; pid=""
    grep -q 'SHUTDOWN_STAGE drained' "$log"
    grep -q 'SHUTDOWN_STAGE window-closed' "$log"
    echo 'PHASE12_PACKAGED_OUTPUT_PASS'
    exit 0
  fi
  sleep .1
done
cat "$log"
exit 1
