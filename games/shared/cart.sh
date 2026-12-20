#!/usr/bin/env bash
# the build steps every native cart shares, sourced by a cart's build.sh once
# it has generated gen/. builds the cart twice from the same source:
#   - a 3ds homebrew rom (.3dsx), with devkitarm and libctru in their container
#   - standalone WebAssembly for the site, with emscripten (emcc on PATH)
# then copies both and the cartridge label into public/carts.
#
#   cart_build <name>      run from the cart's directory

# the cart contract's functions (games/shared/source/cart.h): all the site calls, no js glue, no imports
CART_EXPORTS="game_init game_save_buffer game_save_size game_boot game_frame game_screens_pointer
  game_audio game_audio_buffer game_save_changed game_save_sync game_reset game_on_title game_event
  game_skip_to_win game_state_save game_state_buffer game_state_load"

cart_build() {
  local name="$1"
  local here root image engine
  here="$(pwd)"
  root="$(cd "$here/../.." && pwd)"
  image="devkitpro/devkitarm:latest"
  engine="$(command -v docker || command -v podman)"

  # the whole of games/ goes in, for the code the carts share (games/shared)
  "$engine" run --rm --user "$(id -u):$(id -g)" -v "$root/games":/work -w "/work/$name" "$image" \
    make -f platform/3ds/Makefile -j"$(nproc)"

  mkdir -p build/web
  emcc -O2 -Wall -std=gnu11 -Isource -Igen -I../shared/source source/*.c ../shared/source/*.c \
    gen/assets.c gen/sounds.c gen/music.c \
    -o "build/web/$name.wasm" \
    -sSTANDALONE_WASM --no-entry -sFILESYSTEM=0 -sINITIAL_MEMORY=8MB -sALLOW_MEMORY_GROWTH=0 \
    -sEXPORTED_FUNCTIONS="$(printf '_%s,' $CART_EXPORTS | sed 's/,$//')"

  mkdir -p "$root/public/carts"
  cp "build/3ds/$name.3dsx" "$root/public/carts/$name.3dsx"
  cp "build/web/$name.wasm" "$root/public/carts/$name.wasm"
  cp gen/label.png "$root/public/carts/$name.png"
  echo "built public/carts/$name.{3dsx,wasm}"
}
