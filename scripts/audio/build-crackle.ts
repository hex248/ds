/**
 * Synthesises the crackle of the tracking band passing the middle of the
 * frame, and writes it to public/audio/crackle.mp3. It lasts exactly as long
 * as the band takes to pass one line, and swells and fades with the band's
 * own strength, so cued as the band reaches the middle it peaks with it.
 *
 * Run: bun run build:audio
 */
import { TRACKING_PASS_SECONDS, TRACKING_SPEED, trackingStrength } from "../../src/scene/tracking";
import { lowpass, normalise, random, SAMPLE_RATE, unitRms, writeMp3 } from "./utils";

/** Rate the rasp's level jumps, in Hz; the shader re-jitters the band's lines at this rate too. */
const JITTER_HZ = 24;
/** Clicks per second at the band's peak. */
const CLICK_RATE = 70;
/** Length of one click, in seconds. */
const CLICK_SECONDS = 0.004;
const RASP_GAIN = 0.35;
const CLICK_GAIN = 1;
const PEAK = 0.6;

function synth(): Float32Array {
  const length = Math.round(SAMPLE_RATE * TRACKING_PASS_SECONDS);
  const rand = random(11);
  const noise = Float32Array.from({ length }, rand);

  // rasp: bright noise, its level jumping like the jittered lines
  const body = lowpass(noise, 0.15);
  const rasp = unitRms(noise.map((v, i) => v - body[i]));

  const out = new Float32Array(length);
  let jitter = 0;
  let clickLeft = 0;
  let clickAmp = 0;
  const clickLength = Math.round(SAMPLE_RATE * CLICK_SECONDS);

  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    // distance of the band's centre from the middle line, as it climbs past
    const strength = trackingStrength((t - TRACKING_PASS_SECONDS / 2) * TRACKING_SPEED);

    if (i % Math.round(SAMPLE_RATE / JITTER_HZ) === 0) jitter = 0.65 + 0.35 * rand();
    let sample = rasp[i] * RASP_GAIN * jitter * strength;

    if (clickLeft === 0 && (rand() + 1) / 2 < (CLICK_RATE * strength) / SAMPLE_RATE) {
      clickLeft = clickLength;
      clickAmp = 0.5 + 0.25 * (rand() + 1);
    }
    if (clickLeft > 0) {
      sample += noise[i] * clickAmp * CLICK_GAIN * (clickLeft / clickLength);
      clickLeft--;
    }
    out[i] = sample;
  }

  // take the edge off, so it sits in the tape rather than on top of it
  return normalise(lowpass(out, 0.55), PEAK);
}

writeMp3("crackle", synth());
