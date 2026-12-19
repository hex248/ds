/**
 * Synthesises a soft, low thump for the full-frame flashes (a cartridge going
 * in, a state saved or loaded, a reset) and writes it to public/audio/thump.mp3:
 * a sine falling in pitch, with a faint muffled knock on top.
 *
 * Run: bun run build:audio
 */
import { lowpass, normalise, random, SAMPLE_RATE, unitRms, writeMp3 } from "./utils";

const SECONDS = 0.7;
/** Pitch of the body as it starts and as it settles, in Hz. */
const START_HZ = 95;
const END_HZ = 42;
/** Time constant of the pitch fall, in seconds. */
const PITCH_FALL = 0.06;
/** Time constant of the body's decay, in seconds. */
const DECAY = 0.16;
/** Attack, in seconds; long enough not to click. */
const ATTACK = 0.004;
const KNOCK_GAIN = 0.25;
/** Time constant of the knock's decay, in seconds. */
const KNOCK_DECAY = 0.012;
const PEAK = 0.7;

function synth(): Float32Array {
  const length = Math.round(SAMPLE_RATE * SECONDS);
  const knockNoise = unitRms(lowpass(Float32Array.from({ length }, random(3)), 0.08));
  const out = new Float32Array(length);
  let phase = 0;

  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const hz = END_HZ + (START_HZ - END_HZ) * Math.exp(-t / PITCH_FALL);
    phase += (2 * Math.PI * hz) / SAMPLE_RATE;
    const envelope = Math.min(t / ATTACK, 1) * Math.exp(-t / DECAY);
    const knock = knockNoise[i] * KNOCK_GAIN * Math.exp(-t / KNOCK_DECAY);
    out[i] = Math.sin(phase) * envelope + knock;
  }

  // fade the tail to silence so the clip ends cleanly
  const tail = Math.round(SAMPLE_RATE * 0.05);
  for (let i = 0; i < tail; i++) out[length - 1 - i] *= i / tail;

  return normalise(out, PEAK);
}

writeMp3("thump", synth());
