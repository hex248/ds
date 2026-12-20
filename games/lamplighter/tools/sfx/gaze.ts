import { db, define, envelope, hz, mix, ms, param, reverb, seconds, sine } from "murmur-audio";

// the cold gaze opening: a high cluster of sines beating against each other
export default define({
  name: "gaze",
  description: "An eerie beating high cluster.",
  duration: seconds(1.4),
  params: {
    seed: param.seed(15),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(500), 1],
        [ms(1200), 0],
      ],
      { curve: "linear" },
    );
    return mix(sine(hz(1174.7)), sine(hz(1180)), sine(hz(1244.5)).gain(db(-4)), sine(hz(587.3)).gain(db(-6)))
      .shape(swell)
      .gain(db(-14))
      .through(reverb({ size: 0.7, decay: seconds(0.9), damping: 0.4, mix: 0.3 }));
  },
});
