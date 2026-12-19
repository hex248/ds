/**
 * Synthesises the ambient hum, a tape deck running in the dark, and writes it
 * to public/audio/hum.mp3:
 *
 * - mains hum: 60 Hz and its harmonics, the 120 Hz transformer buzz loudest
 * - motor whine: a thin high tone that drifts in pitch (wow and flutter)
 * - tape hiss, bright and steady, over a little low rumble
 *
 * Every component repeats exactly every LOOP_SECONDS, so playing the window
 * [LOOP_START, LOOP_START + LOOP_SECONDS] on repeat is seamless. The padding
 * around that window absorbs MP3 encoder delay; see HUM in src/audio/ambience.ts.
 *
 * Run: bun run build:audio
 */
import { loopedLowpass, normalise, random, SAMPLE_RATE, unitRms, writeMp3 } from "./utils";

const LOOP_SECONDS = 4;
const TOTAL_SECONDS = 6;

// every frequency is a whole multiple of 1 / LOOP_SECONDS (0.25 Hz)
const MAINS: [hz: number, amp: number][] = [
  [60, 0.45],
  [60.5, 0.15], // beats against 60 Hz, a slow throb
  [120, 1],
  [180, 0.4],
  [240, 0.14],
  [300, 0.12],
  [420, 0.05],
];

/** Motor whine fundamental and its overtone, in Hz. */
const WHINE_HZ = 742.5;
const WHINE_PARTIALS: [multiple: number, amp: number][] = [
  [1, 0.05],
  [2, 0.018],
];
/** Wow: slow pitch drift, as a fraction of the pitch, and its rate in Hz. */
const WOW = { depth: 0.012, hz: 0.5 };
/** Flutter: faster, shallower pitch drift. */
const FLUTTER = { depth: 0.003, hz: 6 };

/** Gentle swell of the mains hum, in Hz. */
const BREATH_HZ = 0.25;
/** RMS of the hiss and rumble; the mains hum's RMS is about 0.85. */
const HISS_GAIN = 0.12;
const RUMBLE_GAIN = 0.15;
const PEAK = 0.5;

function synth(): Float32Array {
  const total = SAMPLE_RATE * TOTAL_SECONDS;
  const loop = SAMPLE_RATE * LOOP_SECONDS;
  const rand = random(7);

  // one loop of noise, filtered as a loop and repeated, so the noise loops too
  const noise = Float32Array.from({ length: loop }, rand);
  const smooth = loopedLowpass(noise, 0.6);
  const body = loopedLowpass(noise, 0.04);
  // hiss: the bright part of the noise, with the harshest top end rolled off
  const hiss = unitRms(smooth.map((v, i) => v - body[i]));
  const rumble = unitRms(loopedLowpass(noise, 0.004));

  const out = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const t = i / SAMPLE_RATE;

    let mains = 0;
    for (const [hz, amp] of MAINS) mains += amp * Math.sin(2 * Math.PI * hz * t);
    const breath = 0.85 + 0.15 * Math.sin(2 * Math.PI * BREATH_HZ * t);

    // the integral of the drifting pitch, so the whine's phase stays periodic
    const phase =
      2 * Math.PI * WHINE_HZ * t +
      ((WHINE_HZ * WOW.depth) / WOW.hz) * Math.sin(2 * Math.PI * WOW.hz * t) +
      ((WHINE_HZ * FLUTTER.depth) / FLUTTER.hz) * Math.sin(2 * Math.PI * FLUTTER.hz * t);
    let whine = 0;
    for (const [multiple, amp] of WHINE_PARTIALS) whine += amp * Math.sin(multiple * phase);

    const j = i % loop;
    out[i] = mains * breath + whine + hiss[j] * HISS_GAIN + rumble[j] * RUMBLE_GAIN;
  }

  return normalise(out, PEAK);
}

writeMp3("hum", synth());
