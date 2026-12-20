import { highpass, hz, lowpass, reverb, type Signal, seconds } from "murmur-audio";

/**
 * How the handheld's sounds reach the player: off the tape, so the top end is gone and the
 * lowest rumble with it, in a small dark room. Every device sound goes through it, so they
 * all sit in the same place under the hum.
 */
export const tape = (input: Signal<"audio">) =>
  input
    .through(lowpass(hz(3400), { resonance: 0.6 }))
    .through(highpass(hz(90)))
    .through(reverb({ size: 0.25, decay: seconds(0.5), damping: 0.7, mix: 0.12 }));
