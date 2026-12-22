#!/usr/bin/env bash
# renders the art bible's gallery into build/bible. the traced sprites read the figure's renders from
# build/figure, so run ../figure/render.sh first (it needs baku), and the maps and backdrops come from
# the game's gen/, so run ../../build.sh first. serve the gallery with serve.ts.
set -euo pipefail

cd "$(dirname "$0")"
for script in palette fx player scene frog characters ui people trainers props deepcaller sunrise title; do bun "$script.cjs" >/dev/null; done
for monster in moldermole barrowking cindernewt wispwyrm brackmaw sorrowpie ghowl bellhermit gloamoth antennare hedgewight bogwarden vesperwing barghest hengelord sluicefang deathwatch selkith hollowcap heathadder settwarden shriekgull ammonarch pyrevixen tidelamp lensgeist deadair rollcall psalmon hagstone; do bun review.cjs "$monster" >/dev/null; done
bun lineup.cjs

# the painted maps and the battle backdrops, from the game's build (run ../../build.sh first)
gen=../../gen
out=../../build/bible
for preview in "$gen"/previews/*.png; do
  name=$(basename "$preview" .png)
  [[ $name == *-walk || $name == *_stage? ]] && continue
  magick "$preview" -scale 200% "$out/map-$name.png"
done
backdrops=()
for bmp in "$gen"/graphics/battle_*.bmp; do
  crop="$out/backdrop-$(basename "$bmp" .bmp).png"
  magick "$bmp" -crop 240x160+0+0 +repage "$crop"
  backdrops+=("$crop")
done
magick "${backdrops[@]}" -bordercolor '#0e0d14' -border 4 +append -scale 200% "$out/backdrops.png"
rm "${backdrops[@]}"
cp "$gen/label.png" "$out/cart-label.png"
# the soundtrack, recorded from the console's mixer (run ../music/record.sh first), and the short
# sounds, which are the raw files, turned down to where the game's mixer plays them
encode() { ffmpeg -y -loglevel error -i "$1" -af "volume=$2" -codec:a libmp3lame -q:a 2 "$out/music-$(basename "$1" .wav).mp3"; }
for wav in ../../build/listen/*.wav; do [[ -f $wav ]] && encode "$wav" 0dB; done
for wav in "$gen"/audio/{sting,effect,cry}_*.wav; do encode "$wav" -5.7dB; done
echo "art bible in $(cd ../../build/bible && pwd)"
