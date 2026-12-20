import { bandpass, db, define, envelope, hz, lowpass, ms, param, pink, reverb, seconds, sweep } from "murmur-audio";

// the boss blowing out the lanterns: a long, hollow gust of wind
export default define({
  name: "gust",
  description: "A long hollow gust.",
  duration: seconds(1.1),
  params: {
    seed: param.seed(14),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(150), 1],
        [ms(500), 0.7],
        [ms(1000), 0],
      ],
      { curve: "linear" },
    );
    return pink()
      .through(bandpass(sweep(hz(300), hz(900), ms(900)), { resonance: 2.5 }))
      .through(lowpass(hz(2500)))
      .shape(swell)
      .gain(db(-2))
      .through(reverb({ size: 0.7, decay: seconds(0.8), damping: 0.6, mix: 0.22 }));
  },
});
