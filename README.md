# ds

A Nintendo DS emulator for the browser, presented on a 3D handheld styled after the 3DS XL, in the VHS style of the other ob248 sites. Pick a cartridge from the shelf (the built-in Sweet Slasher, or your own `.nds` file) and play it with a keyboard, a controller, or the mouse on the lower screen. DS games play pillarboxed on the wide top screen, as on a real 3DS.

- **Emulation:** DeSmuME (the [44670/desmume-wasm](https://github.com/44670/desmume-wasm) port), compiled to WebAssembly and run in a worker. No BIOS or firmware files needed.
- **Native games:** Sweet Slasher is a 3DS game at the 3DS XL's resolution (400x240 and 320x240), not a DS ROM. The site runs a WebAssembly build of it through the same worker protocol as DeSmuME (`src/emu/native-worker.ts`).
- **Saves:** in-game saves are written to IndexedDB automatically, keyed by a hash of the ROM. Four save-state slots per game.
- **Look:** the scene renders at 1/4 resolution through one VHS post pass. The screens and their glass are drawn at full resolution and composited after the glow and colour smear, so games stay legible.

## Running

```sh
bun install
bun run dev
```

The compiled core (`core/dist`), the models (`public/models`) and the built-in games (`public/carts`) are kept in the repo, so none of the toolchains are needed to work on the site.

## Rebuilding the core

Needs [Emscripten](https://emscripten.org/docs/getting_started/downloads.html) on `PATH`.

```sh
source /path/to/emsdk/emsdk_env.sh
bun run build:core          # release build into core/dist
DEBUG=1 bun run build:core  # symbols and runtime assertions, for stack traces
```

`core/build.sh` clones DeSmuME at a pinned commit into `core/vendor`, applies `core/patches`, and links it with `core/bridge.cpp`, the C API the worker calls.

## Rebuilding the model

Needs Baku (`ba`, headless Blender).

```sh
bun run build:model                        # public/models/{ds,ds-pieces,cart,wraith}.glb and public/favicon.png
./scripts/model/build.sh --preview         # also scripts/model/preview.png and cart-preview.png
```

The site finds parts of the model by object name (`Lid`, `ScreenTop`, `Btn_A`, ...) and styles them by material name, so keep both when editing `scripts/model/ds.js` or `scripts/model/cart.js`. Each cartridge's art goes on the `CartLabel` quad.

## Rebuilding the games

Needs bun, Docker (for devkitPro's `devkitpro/devkitarm` image, with libctru) and [Emscripten](https://emscripten.org/docs/getting_started/downloads.html) on `PATH`.

```sh
./games/sweet-slasher/build.sh   # public/carts/sweet-slasher.{3dsx,wasm,png}
```

Sweet Slasher is one portable C core (`source/`, see `source/core.h`) that draws both screens and mixes its own sound in software. It's built twice:

- `platform/3ds`: a homebrew `.3dsx` for a real 3DS or an emulator such as Azahar. Copy it to `/3ds/` on the SD card and start it from the Homebrew Launcher. Sound needs the DSP firmware dumped to the SD card. The best time is kept in `/3ds/sweet-slasher/best.sav`.
- WebAssembly with no imports or JS glue, which the site loads as a native cartridge.

The scripts in `tools` generate the art, label, icon and sounds into `gen/`:

- Sound effects are [murmur](https://www.npmjs.com/package/murmur-audio) sounds in `tools/sfx`, rendered by `tools/sounds.ts` into 16-bit samples.
- Music is written as text, bar by bar, in `tools/music/songs` (the notation is described in `tools/music/format.ts`). `tools/music.ts` checks each song (bar lengths, key, range, leaps, chord tones, the loop's seam) and compiles it into note data that `source/synth.c`, a small stereo synth and sequencer, plays at runtime.
- `bun tools/listen.ts [song...] [--stems]`, run from the game's directory after `tools/music.ts`, renders the songs with the same synth (built with the host's `cc`) into `gen/listen/*.wav` and measures them.

## Rebuilding the audio

Needs ffmpeg with libmp3lame.

```sh
bun run build:audio   # public/audio/*.mp3
```

The ending's sounds (`scripts/audio/scare`) are written for [murmur](https://www.npmjs.com/package/murmur-audio), a dev dependency.

The scripts in `scripts/audio` synthesise every sound, seeded so rebuilds are identical. As the tape's tracking band passes, the hum sags in pitch for exactly as long as the band takes to cross a line, using its speed and width from `src/scene/tracking.ts`, which the post shader also reads.

## Controls

Listed in the site's controls panel, which is generated from `src/input/bindings.ts`.

## Licence

DeSmuME is GPL-2.0-or-later, so builds of this site that include the core are distributed under the GPL.
