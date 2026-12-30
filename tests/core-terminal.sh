#!/usr/bin/env bash
# Record only the disposable, synthetic project. No user profile or SDK pairing here.
set -euo pipefail
cd "$BOWL_FIXTURE_PROJECT/mixed"
if [[ ${1:-} = inside ]]; then
  sleep 1
  PS4='$ '
  set -x
  ../.venv/bin/python process.py --data students.xlsx --data marks.csv --data attendance.json
  set +x
  sleep 2
  set -x
  node process.mjs --data students.xlsx --data marks.csv --data attendance.json
  set +x
  sleep 2
  python3 - <<'PY'
import json
from pathlib import Path
data = [json.loads(p.read_text()) for p in Path('.').glob('prepared-*/eligible.json')]
assert len(data) == 2 and data[0] == data[1]
assert [row['percentage'] for row in data[0]] == ['75.00','82.00']
print('\nVerified Python and JavaScript output\n')
print('ROLL    TOTAL    PERCENTAGE    RESULT')
for row in data[0]:
    print('{roll_number:8}{total:9}{percentage:14}{result}'.format(**row))
PY
  touch .verified
  sleep 4
  exit
fi
ffmpeg -nostdin -loglevel error -y -f x11grab -framerate 12 -video_size 1440x800 -i "$DISPLAY" -c:v libx264 -crf 17 -preset ultrafast -pix_fmt yuv420p -movflags +faststart /tmp/video/prepare.mp4 &
rec=$!
trap 'kill -INT "$rec" 2>/dev/null || true' EXIT
xterm -geometry 108x30+12+12 -fa 'DejaVu Sans Mono' -fs 15 -bg '#10171f' -fg '#f3f6f9' -e bash "$1" inside
kill -INT "$rec"
wait "$rec" || test "$?" = 255
trap - EXIT
test -f .verified
ffmpeg -v error -xerror -i /tmp/video/prepare.mp4 -f null -
