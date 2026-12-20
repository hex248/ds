/**
 * Renders the handheld's own sounds with murmur (the sound files in device/) and writes them
 * to public/audio as MP3s: the cartridge's flight, slide, seating click and eject pop, the
 * turn's whoosh, the lid's hinge and its snap shut, and the shelf's hover tick. Each is
 * levelled to the same loudness, so their volumes in src/audio/ambience.ts mean something.
 * Seeded, so rebuilds are identical.
 *
 * Run: bun run build:audio
 */
import { analyze, encodeWav, renderSound } from "murmur-audio";
import click from "./device/click";
import hinge from "./device/hinge";
import pop from "./device/pop";
import shut from "./device/shut";
import slide from "./device/slide";
import spin from "./device/spin";
import swish from "./device/swish";
import tick from "./device/tick";
import { wavToMp3 } from "./utils";

/** Loudness each sound is levelled to, in LUFS. */
const TARGET = -18;
/** The loudest a sample may reach after levelling, in dBFS. */
const CEILING = -1;

for (const sound of [swish, slide, click, spin, hinge, shut, pop, tick]) {
  const { buffer } = renderSound(sound);
  const { loudness, peak } = analyze(buffer);
  const headroom = 10 ** ((CEILING - peak) / 20);
  const gain = loudness === null ? headroom : Math.min(10 ** ((TARGET - loudness) / 20), headroom);
  for (const channel of [buffer.left, buffer.right]) for (let i = 0; i < channel.length; i++) channel[i] *= gain;
  const after = analyze(buffer);
  console.log(sound.name.padEnd(6), `${after.loudness?.toFixed(1)} LUFS, peak ${after.peak.toFixed(1)} dBFS`);
  wavToMp3(sound.name, encodeWav(buffer, 16));
}
