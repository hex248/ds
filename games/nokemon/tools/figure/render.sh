#!/usr/bin/env bash
# renders the 3d figure for the art bible's traced sprites (the battle back sprite and the portrait)
# into build/figure, through baku. figure.blend holds the figure: blender's cc0 male base mesh, rigged,
# dressed (materials double as the tracer's regions) and with hair. the poses live in poses.js.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
out="$(cd "$here/../.." && pwd)/build/figure"
session="nokemon-figure"
mkdir -p "$out"

run() {
  ba --session "$session" script "$here/$1" --timeout_ms 600000 --root "$out" --module_paths "$here" \
    --params "{\"out\": \"$out\"}" >/dev/null
}

ba --session "$session" session.open --path "$here/figure.blend" >/dev/null
run keys.js
run backsprite.js
run portrait.js
ba --session "$session" session.shutdown >/dev/null
echo "figure renders in $out"
