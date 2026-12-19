import { db, define, hz, lowpass, mix, ms, noise, param, perc, saturate, seconds, square, sweep } from "murmur-audio";

// pip getting bitten: a sour buzzing drop with a crunch on the front
export default define({
  name: "hurt",
  description: "The hero taking damage.",
  duration: seconds(0.26),
  params: {
    seed: param.seed(6),
  },

  render: () => {
    const buzz = square(sweep(hz(330), hz(105), ms(200)), { width: 0.5 })
      .through(saturate({ drive: db(6) }))
      .through(lowpass(hz(3500)))
      .shape(perc({ attack: ms(1), decay: ms(240) }));
    const crunch = noise()
      .through(lowpass(hz(3000)))
      .shape(perc({ attack: ms(0.5), decay: ms(45) }))
      .gain(db(-4));
    return mix(buzz, crunch).gain(db(-10));
  },
});
