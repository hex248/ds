#!/usr/bin/env bash
# renders the art bible's gallery into build/bible. the traced sprites read the figure's renders from
# build/figure, so run ../figure/render.sh first (it needs baku). serve the gallery with serve.ts.
set -euo pipefail

cd "$(dirname "$0")"
for script in palette player scene frog characters ui; do bun "$script.cjs" >/dev/null; done
echo "art bible in $(cd ../../build/bible && pwd)"
