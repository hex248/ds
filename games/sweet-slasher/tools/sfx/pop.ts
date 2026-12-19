import {
  bandpass,
  db,
  define,
  hz,
  lowpass,
  mix,
  ms,
  noise,
  param,
  perc,
  reverb,
  seconds,
  square,
  sweep,
} from "murmur-audio";

// a sweet bursting: a bright chip blip flicking upwards with a soft pop of air
export default define({
  name: "pop",
  description: "A cheerful candy pop.",
  duration: seconds(0.13),
  params: {
    seed: param.seed(3),
  },

  render: () => {
    const blip = square(sweep(hz(420), hz(1500), ms(55)), { width: 0.5 })
      .through(lowpass(hz(5000)))
      .shape(perc({ attack: ms(0.8), decay: ms(90) }));
    const puff = noise()
      .through(bandpass(hz(1600), { resonance: 1.2 }))
      .shape(perc({ attack: ms(0.5), decay: ms(14) }))
      .gain(db(-4));
    return mix(blip, puff)
      .gain(db(-9))
      .through(reverb({ size: 0.1, decay: seconds(0.15), mix: 0.08 }));
  },
});
