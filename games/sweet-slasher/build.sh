#!/usr/bin/env bash
# builds sweet slasher and copies the rom and its cartridge label into public/carts.
# needs bun and docker (or podman); blocksds runs in its container.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
image="skylyrac/blocksds:slim-latest"
engine="$(command -v docker || command -v podman)"

cd "$here"
bun tools/assets.ts
bun tools/audio.ts

"$engine" run --rm --user "$(id -u):$(id -g)" -v "$here":/work -w /work "$image" make -j"$(nproc)"

mkdir -p "$root/public/carts"
cp sweet-slasher.nds "$root/public/carts/sweet-slasher.nds"
cp gen/label.png "$root/public/carts/sweet-slasher.png"
echo "built public/carts/sweet-slasher.nds"
