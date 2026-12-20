import { highpass, hz, lowpass, reverb, type Signal, seconds } from "murmur-audio";

/**
 * How the handheld's sounds reach the player: off the tape, so the very top end is gone and
 * the lowest rumble with it. The cut sits high enough that clicks keep their snap. Every
 * device sound goes through it, so they all sit in the same place under the hum.
 *
 * Longer sounds sit in a small dark room; clicks are left `dry`, as any tail blunts them.
 */
export const tape = (input: Signal<"audio">, { dry = false } = {}) => {
  const filtered = input.through(lowpass(hz(7000), { resonance: 0.6 })).through(highpass(hz(150)));
  return dry ? filtered : filtered.through(reverb({ size: 0.15, decay: seconds(0.25), damping: 0.6, mix: 0.06 }));
};
