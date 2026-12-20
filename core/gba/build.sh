#!/usr/bin/env bash
# builds the mgba core to wasm: core/dist/mgba.{js,wasm}, for game boy advance, game boy
# and game boy color games (see bridge.c and src/emu/gba-worker.ts).
# needs emscripten and cmake on PATH (source emsdk_env.sh first).
set -euo pipefail

MGBA_REPO="https://github.com/mgba-emu/mgba.git"
# the 0.10.5 release
MGBA_COMMIT="26b7884bc25a5933960f3cdcd98bac1ae14d42e2"

here="$(cd "$(dirname "$0")" && pwd)"
vendor="$here/vendor/mgba"
obj="$here/build"
out="$here/../dist"

if [ ! -d "$vendor/.git" ]; then
  git clone --filter=blob:none "$MGBA_REPO" "$vendor"
fi
git -C "$vendor" checkout -q "$MGBA_COMMIT"
# start from a clean tree, then apply our changes
git -C "$vendor" checkout -q -- .
for patch in "$here"/patches/*.patch; do
  git -C "$vendor" apply "$patch"
done

# the library alone: no frontends, no optional dependencies, no threads
mkdir -p "$obj" "$out"
emcmake cmake -S "$vendor" -B "$obj" -DCMAKE_POLICY_VERSION_MINIMUM=3.5 -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_C_FLAGS="-D_GNU_SOURCE -fwrapv" \
  -DLIBMGBA_ONLY=ON -DBUILD_STATIC=ON -DBUILD_SHARED=OFF -DDISABLE_DEPS=ON \
  -DM_CORE_GBA=ON -DM_CORE_GB=ON \
  -DUSE_ZLIB=OFF -DUSE_PNG=OFF -DUSE_LIBZIP=OFF -DUSE_MINIZIP=OFF -DUSE_SQLITE3=OFF -DUSE_ELF=OFF \
  -DUSE_LZMA=OFF -DUSE_LUA=OFF -DENABLE_SCRIPTING=OFF -DUSE_DEBUGGERS=OFF -DUSE_GDB_STUB=OFF \
  -DUSE_EDITLINE=OFF -DUSE_FFMPEG=OFF -DUSE_DISCORD_RPC=OFF -DUSE_EPOXY=OFF \
  -DBUILD_GL=OFF -DBUILD_GLES2=OFF -DBUILD_GLES3=OFF >/dev/null
emmake make -C "$obj" -j"$(nproc)" >/dev/null

# the bridge sees mgba's headers exactly as the library was built, so its structs match
defines="$(sed -n 's/^C_DEFINES = //p' "$obj/CMakeFiles/mgba.dir/flags.make")"
# shellcheck disable=SC2086
emcc -O3 -std=gnu11 -D_GNU_SOURCE $defines \
  -I"$vendor/include" -I"$obj/include" \
  "$here/bridge.c" "$obj/libmgba.a" -o "$out/mgba.js" \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createMgba \
  -s ENVIRONMENT=worker -s ALLOW_MEMORY_GROWTH=1 -s INITIAL_MEMORY=64MB \
  -s FILESYSTEM=0 -s INVOKE_RUN=0 \
  -s EXPORTED_RUNTIME_METHODS='["HEAPU8","HEAP16"]' \
  -s EXPORTED_FUNCTIONS='["_malloc","_free"]'

echo "built $(du -h "$out/mgba.wasm" | cut -f1) wasm"
