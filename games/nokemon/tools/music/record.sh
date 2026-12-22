#!/usr/bin/env bash
# builds a bare cart that only plays the songs, then records each through the emulator into build/listen
# (or just the ones named), to compare and measure them as the console mixes them.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
cart="$root/build/jukebox"
image="$(grep '^IMAGE=' "$root/build.sh" | cut -d'"' -f2)"
cd "$root"
bun tools/music.ts
mkdir -p "$cart/source" "$cart/graphics"
cp tools/music/jukebox.cpp "$cart/source/main.cpp"
# the stings are in there too, and only the songs are played
sed -e 's/^TARGET .*/TARGET := jukebox/' -e 's/^BUILD .*/BUILD := build/' \
  -e 's#^LIBBUTANO .*#LIBBUTANO := ../../vendor/butano/butano#' -e 's/^SOURCES .*/SOURCES := source/' \
  -e 's/^INCLUDES .*/INCLUDES := source/' -e 's/^DATA  .*/DATA :=/' -e 's/^GRAPHICS .*/GRAPHICS := graphics/' \
  -e 's#^AUDIO  .*#AUDIO := ../../gen/audio#' -e 's/^AUDIOBACKEND.*/AUDIOBACKEND := maxmod/' Makefile >"$cart/Makefile"
"$(command -v docker || command -v podman)" run --rm --user "$(id -u):$(id -g)" -v "$root":/work \
  -w /work/build/jukebox "$image" make -j"$(nproc)" >"$cart/build.log" 2>&1 || { tail -30 "$cart/build.log"; exit 1; }
bun tools/music/record.ts "$@"
