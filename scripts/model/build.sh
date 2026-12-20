#!/usr/bin/env bash
# builds public/models/ds.glb, its broken pieces (ds-pieces.glb), public/favicon.png,
# public/models/gbasp.glb, public/models/gba-cart.glb, public/models/cart.glb and public/models/wraith.glb
# with baku (blender). pass --preview to also write contact sheets to
# scripts/model/preview.png, gbasp-preview.png, gba-cart-preview.png, cart-preview.png and wraith-preview.png. the wraith is
# built from a cc0 asset bundle that fetch-assets.sh downloads first.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
mkdir -p "$root/public/models"

preview="null"
gbasp_preview="null"
gba_cart_preview="null"
cart_preview="null"
if [ "${1:-}" = "--preview" ]; then
  preview="\"$here/preview.png\""
  gbasp_preview="\"$here/gbasp-preview.png\""
  gba_cart_preview="\"$here/gba-cart-preview.png\""
  cart_preview="\"$here/cart-preview.png\""
fi

ba --session ds-model script "$here/ds.js" --root "$root" \
  --params "{\"out\":\"$root/public/models/ds.glb\",\"pieces\":\"$root/public/models/ds-pieces.glb\",\"favicon\":\"$root/public/favicon.png\",\"preview\":$preview}"
ba --session ds-model script "$here/gbasp.js" --root "$root" \
  --params "{\"out\":\"$root/public/models/gbasp.glb\",\"preview\":$gbasp_preview}"
ba --session ds-model script "$here/gba-cart.js" --root "$root" \
  --params "{\"out\":\"$root/public/models/gba-cart.glb\",\"preview\":$gba_cart_preview}"
ba --session ds-model script "$here/cart.js" --root "$root" \
  --params "{\"out\":\"$root/public/models/cart.glb\",\"preview\":$cart_preview}"
bundle="$("$here/fetch-assets.sh")"
wraith_preview="null"
if [ "${1:-}" = "--preview" ]; then
  wraith_preview="\"$here/wraith-preview.png\""
fi
ba --session ds-model script "$here/wraith.js" --root "$root" --timeout_ms 1800000 \
  --params "{\"out\":\"$root/public/models/wraith.glb\",\"bundle\":\"$bundle\",\"preview\":$wraith_preview}"
ba --session ds-model session.shutdown >/dev/null
