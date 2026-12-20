import { db, define, hz, ms, param, perc, reverb, seconds, sine, sweep } from "murmur-audio";

// the boss shedding a wisp: a little falling bloop
export default define({
  name: "shed",
  description: "A small falling bloop.",
  duration: seconds(0.4),
  params: {
    seed: param.seed(18),
  },

  render: () =>
    sine(sweep(hz(1200), hz(500), ms(180)))
      .shape(perc({ attack: ms(2), decay: ms(200) }))
      .gain(db(-10))
      .through(reverb({ size: 0.5, decay: seconds(0.4), damping: 0.5, mix: 0.25 })),
});
