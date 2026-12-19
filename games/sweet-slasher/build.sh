#!/usr/bin/env bash
# builds sweet slasher for the 3ds xl, twice from the same source:
#   - a 3ds homebrew rom (.3dsx), with devkitarm and libctru in their container
#   - standalone WebAssembly for the site, with emscripten (emcc on PATH)
# then copies both and the cartridge label into public/carts.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
image="devkitpro/devkitarm:latest"
engine="$(command -v docker || command -v podman)"

cd "$here"
bun tools/assets.ts
bun tools/sounds.ts
bun tools/music.ts

"$engine" run --rm --user "$(id -u):$(id -g)" -v "$here":/work -w /work "$image" \
  make -f platform/3ds/Makefile -j"$(nproc)"

# the core's functions are all the site calls (see source/core.h); no js glue, no imports
exports="ss_init ss_save_buffer ss_boot ss_frame ss_audio ss_audio_buffer ss_save_changed ss_save_size ss_save_sync ss_reset ss_event ss_on_title ss_skip_to_win
  ss_state_save ss_state_buffer ss_state_load ss_screens_pointer"
mkdir -p build/web
emcc -O2 -Wall -std=gnu11 -Isource -Igen source/*.c gen/assets.c gen/sounds.c gen/music.c \
  -o build/web/sweet-slasher.wasm \
  -sSTANDALONE_WASM --no-entry -sFILESYSTEM=0 -sINITIAL_MEMORY=8MB -sALLOW_MEMORY_GROWTH=0 \
  -sEXPORTED_FUNCTIONS="$(printf '_%s,' $exports | sed 's/,$//')"

mkdir -p "$root/public/carts"
cp build/3ds/sweet-slasher.3dsx "$root/public/carts/sweet-slasher.3dsx"
cp build/web/sweet-slasher.wasm "$root/public/carts/sweet-slasher.wasm"
cp gen/label.png "$root/public/carts/sweet-slasher.png"
echo "built public/carts/sweet-slasher.{3dsx,wasm}"
