// renders songs with the shared synth into wavs and measures them, so they can be checked
// without hearing them. a game's tools/listen.ts calls listen with its songs.

import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyze, decodeWav } from "murmur-audio";
import { compile, TICKS_PER_BEAT } from "./compile.ts";
import type { Song } from "./format.ts";

/** the 3ds's rate, which the games mix at there */
const RATE = 32000;
const shared = join(import.meta.dir, "..", "..", "source");

const run = (command: string, args: string[]) => {
  const result = spawnSync(command, args, { stdio: ["ignore", "inherit", "inherit"] });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

/**
 * renders `songs` with the shared synth (built natively with cc) into the game's gen/listen/*.wav and
 * measures them. `args` are the command line: song names to render just those, `--stems` for each
 * channel on its own too. `curdleAt` gives the seconds into a song its chord curdles, or -1.
 */
export function listen(songs: Song[], root: string, args: string[], curdleAt: (name: string) => number = () => -1) {
const out = join(root, "gen", "listen");
const binary = join(out, "render");
mkdirSync(out, { recursive: true });
run("cc", [
  "-O2",
  "-Wall",
  "-Wextra",
  "-std=gnu11",
  `-I${shared}`,
  `-I${join(root, "gen")}`,
  join(shared, "synth.c"),
  join(root, "gen", "music.c"),
  join(import.meta.dir, "render.c"),
  "-lm",
  "-o",
  binary,
]);

const stems = args.includes("--stems");
const wanted = args.filter((a) => !a.startsWith("--"));
const fmt = (n: number | null, digits = 1) => (n === null ? "-" : n.toFixed(digits));

for (const [index, song] of songs.entries()) {
  if (wanted.length && !wanted.includes(song.name)) continue;
  const c = compile(song);
  const secondsPerTick = 60 / song.bpm / TICKS_PER_BEAT;
  const length = c.lengthTicks * secondsPerTick;
  const loopLength = (c.lengthTicks - c.loopTick) * secondsPerTick;
  // a loop plays through and round again, to hear the seam; the rest ring out
  const seconds = c.loops ? length + Math.min(loopLength, 8) : length + 3;
  const curdle = curdleAt(song.name);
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
}
