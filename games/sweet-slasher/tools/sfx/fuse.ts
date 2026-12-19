import {
  bandpass,
  db,
  define,
  highpass,
  hz,
  lfo,
  lowpass,
  mix,
  ms,
  noise,
  param,
  perc,
  seconds,
  square,
  sweep,
} from "murmur-audio";

// a fizz bomb arming: a sputtering fizz with a quick rising tick under it
export default define({
  name: "fuse",
  description: "A sputtering fuse being lit.",
  duration: seconds(0.32),
  params: {
    seed: param.seed(14),
  },

  render: () => {
    const fizz = noise()
      .through(highpass(hz(2500)))
      .through(lowpass(hz(8000)))
      .gain(lfo(hz(28), { min: 0.25, max: 1, shape: "square" }))
      .shape(perc({ attack: ms(4), decay: ms(320) }));
    const tick = square(sweep(hz(600), hz(1400), ms(280)), { width: 0.125 })
      .through(bandpass(hz(1200), { resonance: 0.8 }))
      .gain(lfo(hz(14), { min: 0, max: 1, shape: "square" }))
      .shape(perc({ attack: ms(2), decay: ms(320) }))
      .gain(db(-10));
    return mix(fizz, tick).gain(db(-8));
  },
});
