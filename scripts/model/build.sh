#!/usr/bin/env bash
# builds public/models/ds.glb and public/favicon.png from ds.js with baku (blender).
# pass --preview to also write a contact sheet to scripts/model/preview.png.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
mkdir -p "$root/public/models"

preview="null"
if [ "${1:-}" = "--preview" ]; then
  preview="\"$here/preview.png\""
fi

ba --session ds-model script "$here/ds.js" --root "$root" \
  --params "{\"out\":\"$root/public/models/ds.glb\",\"favicon\":\"$root/public/favicon.png\",\"preview\":$preview}"
ba --session ds-model session.shutdown >/dev/null
