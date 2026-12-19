import {
  db,
  define,
  highpass,
  hz,
  lowpass,
  mix,
  ms,
  noise,
  param,
  perc,
  seconds,
  sine,
  square,
  sweep,
} from "murmur-audio";

// a blow landing on a sweet: a tight, rubbery thwack, short enough to stack
export default define({
  name: "hit",
  description: "A short, punchy hit tick.",
  duration: seconds(0.08),
  params: {
    seed: param.seed(2),
  },

  render: () => {
    const body = sine(sweep(hz(820), hz(190), ms(45))).shape(perc({ attack: ms(0.6), decay: ms(60) }));
    const bite = square(sweep(hz(600), hz(160), ms(30)))
      .through(lowpass(hz(3000)))
      .shape(perc({ attack: ms(0.6), decay: ms(28) }))
      .gain(db(-12));
    const click = noise()
      .through(highpass(hz(2500)))
      .through(lowpass(hz(7000)))
      .shape(perc({ attack: ms(0.5), decay: ms(6) }))
      .gain(db(-10));
    return mix(body, bite, click).gain(db(-6));
  },
});
