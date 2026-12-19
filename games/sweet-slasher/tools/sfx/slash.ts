import {
  bandpass,
  db,
  define,
  envelope,
  hz,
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

// pip's swirl: a quick airy swish with a little chip chirp falling through it
export default define({
  name: "slash",
  description: "A fast candy-sword swish.",
  duration: seconds(0.18),
  params: {
    seed: param.seed(1),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(45), 1],
        [ms(170), 0],
      ],
      { curve: "linear" },
    );
    const air = noise()
      .through(bandpass(sweep(hz(900), hz(3600), ms(150)), { resonance: 1.6 }))
      .through(lowpass(hz(6000)))
      .shape(swell);
    const chirp = square(sweep(hz(1400), hz(520), ms(120)), { width: 0.25 })
      .through(lowpass(hz(5000)))
      .shape(perc({ attack: ms(1), decay: ms(110) }))
      .gain(db(-14));
    return mix(air, chirp).gain(db(-6));
  },
});
