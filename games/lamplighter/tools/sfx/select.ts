import { bandpass, db, define, hz, mix, ms, noise, param, perc, seconds, sine } from "murmur-audio";

// a menu choice: a small wooden tock
export default define({
  name: "select",
  description: "A small wooden tock.",
  duration: seconds(0.08),
  params: {
    seed: param.seed(8),
  },

  render: () => {
    const wood = sine(hz(1150)).shape(perc({ attack: ms(0.5), decay: ms(45) }));
    const click = noise()
      .through(bandpass(hz(2500), { resonance: 1.5 }))
      .shape(perc({ attack: ms(0.3), decay: ms(10) }))
      .gain(db(-8));
    return mix(wood, click).gain(db(-8));
  },
});
