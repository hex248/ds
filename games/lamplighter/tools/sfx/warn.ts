import { brown, db, define, hz, lowpass, mix, ms, param, perc, reverb, seconds, sine, sweep } from "murmur-audio";

// an attack coming: two taiko strikes, the second a little lower
export default define({
  name: "warn",
  description: "Two low taiko strikes.",
  duration: seconds(0.9),
  params: {
    seed: param.seed(11),
  },

  render: () => {
    const drum = (pitch: number) =>
      mix(
        sine(sweep(hz(pitch * 1.6), hz(pitch), ms(60))).shape(perc({ attack: ms(1), decay: ms(320) })),
        brown()
          .through(lowpass(hz(900)))
          .shape(perc({ attack: ms(1), decay: ms(90) }))
          .gain(db(-6)),
      );
    return mix(drum(92), drum(78).at(ms(220)))
      .gain(db(-4))
      .through(reverb({ size: 0.6, decay: seconds(0.7), damping: 0.6, mix: 0.2 }));
  },
});
