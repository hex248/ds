#!/usr/bin/env bash
# builds nokémon for the site's gba sp: generates gen/ from the art bible (tools/), fetches butano at a
# pinned commit into vendor/, builds the rom in a pinned devkitarm container, then copies the rom and
# the cartridge label into public/carts.
set -euo pipefail

BUTANO_REPO="https://github.com/GValiente/butano.git"
# the 21.11.0 release
BUTANO_COMMIT="d09cd3552e54145194d6af3f4f6ef7293be5d0ce"
# devkitarm (gcc 16.1) with python 3.11, which butano's asset tools need
IMAGE="devkitpro/devkitarm@sha256:116afba8df8453961de2936ffab20dd441edf4d682856c1ec8b0e53d7ed0bbf5"

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
vendor="$here/vendor/butano"
cd "$here"

if [ ! -d "$vendor/.git" ]; then
  git clone --filter=blob:none "$BUTANO_REPO" "$vendor"
fi
git -C "$vendor" checkout -q "$BUTANO_COMMIT"

bun tools/assets.ts
bun tools/music.ts >/dev/null

engine="$(command -v docker || command -v podman)"
"$engine" run --rm --user "$(id -u):$(id -g)" -v "$here":/work -w /work "$IMAGE" make -j"$(nproc)"

mkdir -p "$root/public/carts"
cp nokemon.gba "$root/public/carts/nokemon.gba"
cp gen/label.png "$root/public/carts/nokemon.png"
echo "built public/carts/nokemon.gba"
