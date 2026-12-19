import { custom, db, define, hz, lowpass, mix, ms, param, perc, reverb, seconds, square, triangle } from "murmur-audio";

// a stampede on its way: a rising two-tone whistle, like a referee's warning
export default define({
  name: "stampede",
  description: "A rising two-tone warning whistle.",
  duration: seconds(0.7),
  params: {
    seed: param.seed(18),
  },

  render: () => {
    const whistle = (from: number, to: number) => {
      // a glide with a fast, whistly warble on it
      const pitch = custom(
        (ctx) =>
          (from + (to - from) * Math.min(1, ctx.time / 0.22)) * (1 + 0.012 * Math.sin(ctx.time * 2 * Math.PI * 22)),
        { unit: "hz" },
      );
      return mix(triangle(pitch), square(pitch, { width: 0.25 }).gain(db(-14))).shape(
        perc({ attack: ms(8), decay: ms(420) }),
      );
    };
    return mix(whistle(880, 1250), whistle(1320, 1860).at(ms(240)))
      .through(lowpass(hz(6000)))
      .gain(db(-8))
      .through(reverb({ size: 0.4, decay: seconds(0.5), damping: 0.5, mix: 0.15 }));
  },
});
