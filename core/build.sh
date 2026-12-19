#!/usr/bin/env bash
# builds the desmume core to wasm: core/dist/desmume.{js,wasm}
# needs emscripten on PATH (source emsdk_env.sh first).
# DEBUG=1 builds without optimisation, with symbols and runtime assertions.
set -euo pipefail

DESMUME_REPO="https://github.com/44670/desmume-wasm.git"
DESMUME_COMMIT="1015846aa90741d22bd0e93286a7921e607685c2"

here="$(cd "$(dirname "$0")" && pwd)"
vendor="$here/vendor/desmume-wasm"
obj="$here/build"
optimise=(-O3 -flto)
link_extra=()
if [ "${DEBUG:-0}" = "1" ]; then
  obj="$here/build-debug"
  optimise=(-O1 -g)
  # assertions need the stdio streams the release build leaves out
  link_extra=(-sASSERTIONS=2 -sFILESYSTEM=1)
fi
out="$here/dist"

if [ ! -d "$vendor/.git" ]; then
  git clone --filter=blob:none "$DESMUME_REPO" "$vendor"
fi
git -C "$vendor" checkout -q "$DESMUME_COMMIT"
# start from a clean tree, then apply our fixes to the core
git -C "$vendor" checkout -q -- .
for patch in "$here"/patches/*.patch; do
  git -C "$vendor" apply "$patch"
done

src="$vendor/desmume/src"

sources=(
  armcpu.cpp arm_instructions.cpp thumb_instructions.cpp bios.cpp cp15.cpp
  common.cpp debug.cpp driver.cpp Database.cpp emufile.cpp encrypt.cpp FIFO.cpp
  firmware.cpp GPU.cpp mc.cpp path.cpp readwrite.cpp wifi.cpp MMU.cpp
  NDSSystem.cpp ROMReader.cpp render3D.cpp rtc.cpp saves.cpp slot1.cpp
  slot2.cpp SPU.cpp matrix.cpp gfx3d.cpp movie.cpp cheatSystem.cpp
  texcache.cpp rasterize.cpp version.cpp
  filter/deposterize.cpp filter/xbrz.cpp
  metaspu/metaspu.cpp
  utils/advanscene.cpp utils/datetime.cpp utils/guid.cpp utils/emufat.cpp
  utils/fsnitro.cpp utils/xstring.cpp utils/vfat.cpp
  utils/dlditool.cpp
  utils/decrypt/crc.cpp utils/decrypt/decrypt.cpp utils/decrypt/header.cpp
  utils/libfat/cache.cpp utils/libfat/directory.cpp utils/libfat/disc.cpp
  utils/libfat/fatdir.cpp utils/libfat/fatfile.cpp utils/libfat/filetime.cpp
  utils/libfat/file_allocation_table.cpp utils/libfat/libfat.cpp
  utils/libfat/libfat_public_api.cpp utils/libfat/lock.cpp
  utils/libfat/partition.cpp
  utils/tinyxml/tinystr.cpp utils/tinyxml/tinyxml.cpp
  utils/tinyxml/tinyxmlerror.cpp utils/tinyxml/tinyxmlparser.cpp
  utils/colorspacehandler/colorspacehandler.cpp
  addons/slot2_auto.cpp addons/slot2_mpcf.cpp addons/slot2_paddle.cpp
  addons/slot2_gbagame.cpp addons/slot2_none.cpp addons/slot2_rumblepak.cpp
  addons/slot2_guitarGrip.cpp addons/slot2_expMemory.cpp addons/slot2_piano.cpp
  addons/slot2_passme.cpp addons/slot1_none.cpp addons/slot1_r4.cpp
  addons/slot1_retail_nand.cpp addons/slot1_retail_auto.cpp
  addons/slot1_retail_mcrom.cpp addons/slot1_retail_mcrom_debug.cpp
  addons/slot1comp_mc.cpp addons/slot1comp_rom.cpp addons/slot1comp_protocol.cpp
  libretro-common/compat/compat_strl.c libretro-common/compat/compat_getopt.c
  libretro-common/file/file_path.c libretro-common/file/retro_dirent.c
  libretro-common/file/retro_stat.c libretro-common/encodings/encoding_utf.c
  libretro-common/rthreads/async_job.c libretro-common/rthreads/rsemaphore.c
  libretro-common/rthreads/rthreads.c

)

flags=(
  "${optimise[@]}" -sUSE_ZLIB=1
  -DHOST_32 -DNDEBUG -DHAVE_LIBZ
  -include sys/types.h -include sys/select.h -include sys/time.h
  -Wno-invalid-offsetof -Wno-deprecated-register -Wno-c++11-narrowing
  -Wno-format -Wno-parentheses-equality -Wno-unused-value
  -I"$src" -I"$src/libretro-common/include" -I"$src/frontend" -I"$vendor/desmume/wasm-port"
)

mkdir -p "$obj" "$out"
objects=()
pids=()
jobs_max="$(nproc)"

compile() {
  local file="$1" target="$2"
  case "$file" in
    *.c) emcc -std=gnu11 -D_GNU_SOURCE -Wno-implicit-function-declaration "${flags[@]}" -c "$file" -o "$target" ;;
    *) em++ -std=gnu++14 "${flags[@]}" -c "$file" -o "$target" ;;
  esac
}

for file in "${sources[@]}" "$here/bridge.cpp"; do
  [[ "$file" = /* ]] || file="$src/$file"
  target="$obj/$(echo "${file#"$vendor"/}" | tr '/' '_').o"
  objects+=("$target")
  if [ ! -f "$target" ] || [ "$file" -nt "$target" ]; then
    compile "$file" "$target" &
    pids+=($!)
    if [ "${#pids[@]}" -ge "$jobs_max" ]; then
      wait "${pids[0]}"
      pids=("${pids[@]:1}")
    fi
  fi
done
for pid in "${pids[@]}"; do wait "$pid"; done

em++ "${optimise[@]}" "${objects[@]}" -o "$out/desmume.js" \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createDesmume \
  -s ENVIRONMENT=worker -s ALLOW_MEMORY_GROWTH=1 -s INITIAL_MEMORY=128MB \
  -s USE_ZLIB=1 -s FILESYSTEM=0 -s INVOKE_RUN=0 \
  -s EXPORTED_RUNTIME_METHODS='["HEAPU8","HEAP16"]' \
  -s EXPORTED_FUNCTIONS='["_malloc","_free"]' \
  "${link_extra[@]}"

echo "built $(du -h "$out/desmume.wasm" | cut -f1) wasm"
