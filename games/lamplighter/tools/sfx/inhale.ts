import { bandpass, brown, db, define, envelope, hz, lowpass, mix, ms, param, pink, reverb, seconds, sweep } from "murmur-audio";

// the boss breathing in: a long rising draw of air
export default define({
  name: "inhale",
  description: "A long rising draw of air.",
  duration: seconds(2),
  params: {
    seed: param.seed(16),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(1100), 1],
        [ms(1400), 0],
      ],
      { curve: "linear" },
    );
    const draw = pink()
      .through(bandpass(sweep(hz(250), hz(1500), ms(1300)), { resonance: 2 }))
      .shape(swell);
    const chest = brown().through(lowpass(hz(200))).shape(swell).gain(db(-6));
    return mix(draw, chest)
      .gain(db(-4))
      .through(reverb({ size: 0.6, decay: seconds(0.6), damping: 0.6, mix: 0.2 }));
  },
});
