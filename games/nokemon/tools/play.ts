// plays nokemon.gba headless in the site's own mgba build (core/dist) and saves screenshots, to check
// a build without a browser. each argument is a step:
//   60            run 60 frames with nothing held
//   right:16      hold keys for 16 frames (keys joined with +, e.g. right+b:8)
//   shot:name     save the screen to build/play/name.png at 3x
// e.g. bun tools/play.ts 90 shot:boot right:40 shot:walked
// --sram=file keeps the cartridge's save in a file: read before the run if it's there, written after.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import createMgba from "../../../core/dist/mgba.js";
import { encodePng } from "../../shared/tools/png.ts";

// the site's key mask (src/input/bindings.ts); the core maps it to the gba's
const KEYS: Record<string, number> = {
  right: 1 << 0,
  left: 1 << 1,
  down: 1 << 2,
  up: 1 << 3,
  select: 1 << 4,
  start: 1 << 5,
  b: 1 << 6,
  a: 1 << 7,
  l: 1 << 10,
  r: 1 << 11,
};
const SCALE = 3;

const here = join(import.meta.dir, "..");
const out = join(here, "build", "play");
mkdirSync(out, { recursive: true });

// the core logs every dma and bios call: keep the output to the screenshots
const quiet = () => {};
const core = await createMgba({
  wasmBinary: readFileSync(join(here, "../../core/dist/mgba.wasm")),
  print: quiet,
  printErr: quiet,
});
core._gba_init(32768);
const rom = readFileSync(join(here, "nokemon.gba"));
core.HEAPU8.set(rom, core._gba_rom_buffer(rom.byteLength));
const sram = process.argv.find((arg) => arg.startsWith("--sram="))?.slice("--sram=".length);
if (sram && existsSync(sram)) {
  const save = readFileSync(sram);
  core.HEAPU8.set(save, core._gba_save_buffer(save.byteLength));
}
if (core._gba_load_rom() !== 0) throw new Error("mgba couldn't load nokemon.gba");
const width = core._gba_width();
const height = core._gba_height();

function shot(name: string) {
  const pointer = core._gba_frame_buffer();
  const pixels = core.HEAPU8.slice(pointer, pointer + width * height * 4);
  const big = new Uint8Array(width * SCALE * height * SCALE * 4);
  for (let y = 0; y < height * SCALE; y++)
    for (let x = 0; x < width * SCALE; x++) {
      const from = (Math.floor(y / SCALE) * width + Math.floor(x / SCALE)) * 4;
      big.set(pixels.subarray(from, from + 4), (y * width * SCALE + x) * 4);
    }
  const file = join(out, `${name}.png`);
  writeFileSync(file, encodePng(width * SCALE, height * SCALE, big));
  console.log(file);
}

let frame = 0;
for (const step of process.argv.slice(2).filter((arg) => !arg.startsWith("--"))) {
  const [what, arg] = step.split(":");
  if (what === "shot") {
    shot(arg);
    continue;
  }
  const keys = arg === undefined ? 0 : what.split("+").reduce((mask, key) => mask | (KEYS[key] ?? 0), 0);
  const frames = Number(arg ?? what);
  if (!Number.isInteger(frames)) throw new Error(`don't understand "${step}"`);
  for (let i = 0; i < frames; i++, frame++) core._gba_run_frame(keys);
}
if (sram && core._gba_save_changed()) {
  const pointer = core._gba_save_pointer();
  writeFileSync(sram, core.HEAPU8.slice(pointer, pointer + core._gba_save_size()));
  console.log(`saved ${sram}`);
}
console.log(`${frame} frames`);
