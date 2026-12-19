#!/usr/bin/env bash
# builds public/models/ds.glb, public/favicon.png and public/models/cart.glb
# with baku (blender). pass --preview to also write contact sheets to
# scripts/model/preview.png and scripts/model/cart-preview.png.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
mkdir -p "$root/public/models"

preview="null"
cart_preview="null"
if [ "${1:-}" = "--preview" ]; then
  preview="\"$here/preview.png\""
  cart_preview="\"$here/cart-preview.png\""
fi

ba --session ds-model script "$here/ds.js" --root "$root" \
  --params "{\"out\":\"$root/public/models/ds.glb\",\"favicon\":\"$root/public/favicon.png\",\"preview\":$preview}"
ba --session ds-model script "$here/cart.js" --root "$root" \
  --params "{\"out\":\"$root/public/models/cart.glb\",\"preview\":$cart_preview}"
ba --session ds-model session.shutdown >/dev/null
