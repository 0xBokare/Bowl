#!/usr/bin/env bash
# Run a pinned Phase 8 checkout, the current checkout, then the offline backup on Phase 8.
set -euo pipefail
root="$PWD"
baseline="$root/phase8-baseline"
test "$(git -C "$baseline" rev-parse HEAD)" = fa3a8c674cc3d5ca7c31ddd07b7d50b52220ecfc
tmp=$(mktemp -d)
server=""
cleanup(){ if [ -n "$server" ]; then kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true; fi; rm -rf "$tmp"; }
trap cleanup EXIT
profile="$tmp/phase9-test-upgrade"
backup="$tmp/phase9-test-rollback"
mkdir -m 700 "$profile"
port=18731
python3 -m http.server "$port" --bind 127.0.0.1 --directory "$root/demo" > "$tmp/server.log" 2>&1 &
server=$!
url="http://127.0.0.1:$port"
for i in $(seq 1 30); do if curl -fs "$url/" >/dev/null; then break; fi; sleep 0.1; done
curl -fs "$url/" >/dev/null
wmctrl -m
probe(){ timeout --signal=TERM --kill-after=10s 75s "$root/node_modules/.bin/electron" "$root/tests/phase9-profile-probe.cjs" "$1" "$2" "$3" "$url" "$tmp/record.json"; }
probe "$baseline" "$profile" seed
cp -a "$profile" "$backup"
probe "$root" "$profile" verify
probe "$baseline" "$backup" verify
echo PHASE9_ACTUAL_PHASE8_UPGRADE_AND_OFFLINE_ROLLBACK_VERIFIED
