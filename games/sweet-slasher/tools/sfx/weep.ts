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
  sine,
  sweep,
} from "murmur-audio";

// a weeper's tears flung: a thick, wet drip and a smaller one after it
export default define({
  name: "weep",
  description: "A wet, heavy drip.",
  duration: seconds(0.22),
  params: {
    seed: param.seed(22),
  },

  render: () => {
    const drop = (from: number, to: number, decay: number) =>
      sine(sweep(hz(from), hz(to), ms(35))).shape(perc({ attack: ms(0.8), decay: ms(decay) }));
    const squelch = noise()
      .through(bandpass(hz(900), { resonance: 2 }))
      .shape(perc({ attack: ms(0.5), decay: ms(18) }))
      .gain(db(-10));
    return mix(drop(380, 950, 80), drop(500, 1150, 50).at(ms(70)).gain(db(-7)), squelch)
      .through(lowpass(hz(3000)))
      .gain(db(-6))
      .through(reverb({ size: 0.3, decay: seconds(0.3), damping: 0.6, mix: 0.2 }));
  },
});
