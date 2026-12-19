// renders the songs with the game's own synth (built natively with cc) into
// gen/listen/*.wav and measures them, so they can be checked without hearing
// them. run from the game's directory, after tools/music.ts:
//
//   bun tools/listen.ts               every song
//   bun tools/listen.ts candy king    just these
//   bun tools/listen.ts --stems       and each channel on its own

import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyze, decodeWav } from "murmur-audio";
import { compile, TICKS_PER_BEAT } from "./music/compile.ts";
import { SONGS } from "./music/songs/index.ts";

/** the 3ds's rate, which the game mixes at there */
const RATE = 32000;
/** the win's chord curdles this far in (WIN_CHEER frames at 60 fps) */
const CURDLE_AT = 210 / 60;

const root = join(import.meta.dir, "..");
const out = join(root, "gen", "listen");
const binary = join(out, "render");
mkdirSync(out, { recursive: true });

const run = (command: string, args: string[]) => {
  const result = spawnSync(command, args, { stdio: ["ignore", "inherit", "inherit"] });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

run("cc", [
  "-O2",
  "-Wall",
  "-Wextra",
  "-std=gnu11",
  "-Isource",
  "-Igen",
  "source/synth.c",
  "gen/music.c",
  "tools/music/render.c",
  "-lm",
  "-o",
  binary,
]);

const args = process.argv.slice(2);
const stems = args.includes("--stems");
const wanted = args.filter((a) => !a.startsWith("--"));
const fmt = (n: number | null, digits = 1) => (n === null ? "-" : n.toFixed(digits));

for (const [index, song] of SONGS.entries()) {
  if (wanted.length && !wanted.includes(song.name)) continue;
  const c = compile(song);
  const secondsPerTick = 60 / song.bpm / TICKS_PER_BEAT;
  const length = c.lengthTicks * secondsPerTick;
  const loopLength = (c.lengthTicks - c.loopTick) * secondsPerTick;
  // a loop plays through and round again, to hear the seam; the rest ring out
  const seconds = c.loops ? length + Math.min(loopLength, 8) : length + 3;
  const curdle = song.name === "win" ? CURDLE_AT : -1;
  const path = join(out, `${song.name}.wav`);
  run(binary, [String(index), String(seconds), String(RATE), "0", String(curdle), path]);
  const { buffer } = decodeWav(readFileSync(path));
  const a = analyze(buffer);
  console.log(
    `${song.name.padEnd(11)} ${fmt(a.duration)} s  peak ${fmt(a.peak)} dBFS  ${fmt(a.loudness)} LUFS  rms ${fmt(a.rms)}  bright ${fmt(a.brightness, 0)} Hz  stereo ${fmt(a.stereoCorrelation, 2)}  clipped ${a.clippedSamples}`,
  );
  for (const w of a.warnings) console.log(`  warning: ${w}`);
  if (!stems) continue;
  const channels = Object.keys(song.channels);
  const all = (1 << channels.length) - 1;
  channels.forEach((name, i) => {
    const stem = join(out, `${song.name}.${name}.wav`);
    run(binary, [String(index), String(seconds), String(RATE), String(all & ~(1 << i)), String(curdle), stem]);
    const s = analyze(decodeWav(readFileSync(stem)).buffer);
    console.log(
      `  ${name.padEnd(9)} peak ${fmt(s.peak)}  ${fmt(s.loudness)} LUFS  bright ${fmt(s.brightness, 0)} Hz  stereo ${fmt(s.stereoCorrelation, 2)}`,
    );
  });
}
console.log(`wavs in ${out}`);
