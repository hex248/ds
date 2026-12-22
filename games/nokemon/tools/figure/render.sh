#!/usr/bin/env bash
# renders the 3d figure for the art bible's traced sprites (the battle back sprite, the portrait and
# the trainers' battle portraits)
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
# the trainers' portraits: each dresses the figure, so each starts from a fresh open
for name in birdwatcher moth_catcher rambler lineworker lizzy edith peat_cutter hedger acolyte gravedigger climber \
  fossil_hunter deckhand fisher beachcomber willow old_gil; do
  ba --session "$session" session.open --path "$here/figure.blend" >/dev/null
  ba --session "$session" script "$here/trainer.js" --timeout_ms 600000 --root "$out" --module_paths "$here" \
    --params "{\"out\": \"$out\", \"name\": \"$name\"}" >/dev/null
done
# the player dancing, for the ending
for pose in left right up down; do
  ba --session "$session" session.open --path "$here/figure.blend" >/dev/null
  ba --session "$session" script "$here/trainer.js" --timeout_ms 600000 --root "$out" --module_paths "$here" \
    --params "{\"out\": \"$out\", \"name\": \"player\", \"pose\": \"$pose\"}" >/dev/null
done
ba --session "$session" session.shutdown >/dev/null
echo "figure renders in $out"
