#!/bin/bash
# Contact sheet of frames, to LOOK AT with the Read tool.
# usage: snap.sh PROJECT_DIR "0.5,3,7.2,12" OUT.jpg [COLSxROWS]
set -e
P="$1"; AT="$2"; OUT="$3"; TILE="${4:-4x2}"
D=$(mktemp -d)
cd "$P"
"$(dirname "$0")/hf" snapshot --at "$AT" --no-end -o "$D" >/dev/null 2>&1 || "$(dirname "$0")/hf" snapshot --at "$AT" --no-end -o "$D"
cd "$D"
for f in *.png; do ffmpeg -v error -y -i "$f" -vf scale=270:-1 "s_$f"; done
ffmpeg -v error -y -pattern_type glob -i 's_*.png' -filter_complex "tile=$TILE" -frames:v 1 "$OUT"
rm -rf "$D"; echo "sheet $OUT"
