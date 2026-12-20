import { db, define, envelope, hz, lowpass, mix, ms, param, pink, reverb, seconds, sine, sweep, bandpass } from "murmur-audio";

// a wisp fading as its lantern goes out: a soft falling sigh
export default define({
  name: "fade",
  description: "A soft falling sigh.",
  duration: seconds(0.8),
  params: {
    seed: param.seed(4),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(60), 1],
        [ms(550), 0],
      ],
      { curve: "linear" },
    );
    const sigh = sine(sweep(hz(880), hz(330), ms(520))).shape(swell);
    const breath = pink()
      .through(bandpass(sweep(hz(1400), hz(500), ms(500)), { resonance: 2 }))
      .shape(swell)
      .gain(db(-10));
    return mix(sigh, breath)
      .through(lowpass(hz(3000)))
      .gain(db(-10))
      .through(reverb({ size: 0.6, decay: seconds(0.6), damping: 0.6, mix: 0.25 }));
  },
});
