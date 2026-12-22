// compiles the songs in tools/music/songs into gba modules (gen/audio/*.xm), with the shared compiler's
// checks. --listen also renders each to gen/listen/*.wav and measures it.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyze, decodeWav } from "murmur-audio";
import { compile } from "../../shared/tools/music/compile.ts";
import { SONGS } from "./music/songs/index.ts";
import { toXm } from "./music/xm.ts";

const gen = join(import.meta.dir, "../gen");
const audio = join(gen, "audio");
const heard = join(gen, "listen");
const listening = process.argv.includes("--listen");
rmSync(audio, { recursive: true, force: true });
mkdirSync(audio, { recursive: true });

for (const song of SONGS) {
  const compiled = compile(song);
  const { bytes, channels, samples } = toXm(song, compiled);
  const file = join(audio, `${song.name}.xm`);
  writeFileSync(file, bytes);
  console.log(compiled.report.join("\n"));
  console.log(`  module: ${channels} channels, ${(samples / 1024).toFixed(0)} KiB of samples`);
  for (const warning of compiled.warnings) console.log(`  warning: ${warning}`);
  if (!listening) continue;
  mkdirSync(heard, { recursive: true });
  const wav = join(heard, `${song.name}.wav`);
  const run = spawnSync(
    "openmpt123",
    ["--batch", "--force", "--samplerate", "32000", "--channels", "2", "--no-float", "--output", wav, file],
    {
      env: { ...process.env, LC_ALL: "C" },
    },
  );
  if (run.status !== 0) throw new Error(`openmpt123: ${run.stderr}`);
  const a = analyze(decodeWav(readFileSync(wav)).buffer);
  console.log(
    `  heard: ${a.duration.toFixed(1)} s, peak ${a.peak?.toFixed(1)} dBFS, ${a.loudness?.toFixed(1)} LUFS, bright ${a.brightness?.toFixed(0)} Hz`,
  );
}
