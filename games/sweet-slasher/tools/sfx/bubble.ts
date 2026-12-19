import { bandpass, db, define, hz, mix, ms, noise, param, perc, seconds, sine, sweep } from "murmur-audio";

// a gum bubble popping: a tiny rising plip with a snap of air
export default define({
  name: "bubble",
  description: "A small bubble pop.",
  duration: seconds(0.06),
  params: {
    seed: param.seed(17),
  },

  render: () => {
    const plip = sine(sweep(hz(650), hz(2100), ms(28))).shape(perc({ attack: ms(0.6), decay: ms(40) }));
    const snap = noise()
      .through(bandpass(hz(3200), { resonance: 1.2 }))
      .shape(perc({ attack: ms(0.4), decay: ms(6) }))
      .gain(db(-6));
    return mix(plip, snap).gain(db(-8));
  },
});
