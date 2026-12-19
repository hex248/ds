/** Shared helpers for the audio build scripts. Needs ffmpeg with libmp3lame. */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export const SAMPLE_RATE = 44100;

const OUT_DIR = path.resolve(import.meta.dir, "../../public/audio");

/** Seeded uniform noise in -1..1, so rebuilds are identical. */
export function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state / 2147483647) * 2 - 1;
  };
}

/**
 * One-pole low-pass over a block that will be looped. The filter runs over
 * the block twice, so its state where the loop wraps matches and there's no
 * click at the seam. `amount` is the smoothing per sample, 0..1.
 */
export function loopedLowpass(input: Float32Array, amount: number) {
  const out = new Float32Array(input.length);
  let state = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < input.length; i++) {
      state += amount * (input[i] - state);
      out[i] = state;
    }
  }
  return out;
}

/** One-pole low-pass, for one-shot sounds. */
export function lowpass(input: Float32Array, amount: number) {
  const out = new Float32Array(input.length);
  let state = 0;
  for (let i = 0; i < input.length; i++) {
    state += amount * (input[i] - state);
    out[i] = state;
  }
  return out;
}

export function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Scales samples to an RMS level of 1, so layers can be mixed by plain gains. */
export function unitRms(samples: Float32Array) {
  const rms = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length) || 1;
  return samples.map((v) => v / rms);
}

/** Scales samples so the loudest one sits at `peak`. */
export function normalise(samples: Float32Array, peak: number) {
  const max = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] / max) * peak;
  return samples;
}

/** 16-bit mono PCM WAV. */
function wav(samples: Float32Array): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2);
  });
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // pcm
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/** Encodes mono samples to public/audio/<name>.mp3. */
export function writeMp3(name: string, samples: Float32Array) {
  wavToMp3(name, wav(samples));
}

/** Encodes a WAV file's bytes to public/audio/<name>.mp3. */
export function wavToMp3(name: string, wavBytes: Uint8Array) {
  const tmp = mkdtempSync(path.join(tmpdir(), `${name}-`));
  const wavPath = path.join(tmp, `${name}.wav`);
  const out = path.join(OUT_DIR, `${name}.mp3`);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(wavPath, wavBytes);

  const result = spawnSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-i", wavPath, "-codec:a", "libmp3lame", "-b:a", "96k", out],
    { stdio: "inherit" },
  );
  rmSync(tmp, { recursive: true, force: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
  console.log(`wrote ${path.relative(process.cwd(), out)}`);
}
