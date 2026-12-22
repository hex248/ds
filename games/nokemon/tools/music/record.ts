// records the jukebox cart (record.sh) in the site's own mgba, so what's heard is the console's mixer:
// each song into build/listen/<name>.wav, played through once with a little of the loop. measures them.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyze, decodeWav } from "murmur-audio";
import createMgba from "../../../../core/dist/mgba.js";
import { compile, TICKS_PER_BEAT } from "../../../shared/tools/music/compile.ts";
import { SONGS } from "./songs/index.ts";

const RATE = 32768;
const FPS = 59.7275;
const RIGHT = 1 << 0;
const A = 1 << 7;
const root = join(import.meta.dir, "../..");
const out = join(root, "build/listen");
mkdirSync(out, { recursive: true });

// butano numbers the modules by file name
const songs = [...SONGS].sort((a, b) => (a.name < b.name ? -1 : 1));
const wanted = process.argv.slice(2);
for (const [index, song] of songs.entries()) {
  if (wanted.length && !wanted.includes(song.name)) continue;
  const core = await createMgba({
    wasmBinary: readFileSync(join(root, "../../core/dist/mgba.wasm")),
    print: () => {},
    printErr: () => {},
  });
  core._gba_init(RATE);
  const rom = readFileSync(join(root, "build/jukebox/jukebox.gba"));
  core.HEAPU8.set(rom, core._gba_rom_buffer(rom.byteLength));
  if (core._gba_load_rom() !== 0) throw new Error("mgba couldn't load the jukebox");
  const chunks: Int16Array[] = [];
  const run = (frames: number, keys: number, keep: boolean) => {
    for (let i = 0; i < frames; i++) {
      core._gba_run_frame(keys);
      const count = core._gba_audio_fill(4096);
      const at = core._gba_audio_buffer() / 2;
      if (keep && count > 0) chunks.push(core.HEAP16.slice(at, at + count * 2));
    }
  };
  run(30, 0, false);
  for (let i = 0; i < index; i++) {
    run(3, RIGHT, false);
    run(3, 0, false);
  }
  const { lengthTicks } = compile(song);
  const seconds = (lengthTicks / TICKS_PER_BEAT) * (60 / song.bpm) + 6;
  run(2, A, true);
  run(Math.round(seconds * FPS), 0, true);

  const samples = new Int16Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) {
    samples.set(c, at);
    at += c.length;
  }
  // the loop's few seconds fade out
  const fade = RATE * 2 * 4;
  for (let i = 0; i < fade; i++) samples[samples.length - 1 - i] *= i / fade;
  const wav = Buffer.alloc(44 + samples.byteLength);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + samples.byteLength, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(samples.byteLength, 40);
  Buffer.from(samples.buffer).copy(wav, 44);
  writeFileSync(join(out, `${song.name}.wav`), wav);
  const a = analyze(decodeWav(wav).buffer);
  console.log(
    `${song.name.padEnd(20)} ${a.duration.toFixed(1)} s  peak ${a.peak?.toFixed(1)}  ${a.loudness?.toFixed(1)} LUFS  bright ${a.brightness?.toFixed(0)} Hz  clipped ${a.clippedSamples}  ${a.warnings.join("; ")}`,
  );
}
