import { brown, db, define, envelope, hz, lowpass, mix, ms, param, reverb, seconds, sine, sweep } from "murmur-audio";

// the fiftieth wisp: the shrine refuses, and the ground starts to shake
export default define({
  name: "rumble",
  description: "A long deep rumble swelling up.",
  duration: seconds(3.6),
  params: {
    seed: param.seed(9),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(1200), 1],
        [ms(2000), 0.8],
        [ms(2900), 0],
      ],
      { curve: "linear" },
    );
    const ground = brown().through(lowpass(hz(260))).shape(swell);
    const groan = sine(sweep(hz(48), hz(62), ms(2600))).shape(swell).gain(db(-4));
    return mix(ground, groan)
      .gain(db(-4))
      .through(reverb({ size: 0.8, decay: seconds(1.2), damping: 0.7, mix: 0.2 }));
  },
});
