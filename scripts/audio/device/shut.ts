import { bandpass, brown, db, define, hz, lowpass, mix, ms, noise, param, perc, seconds, strike } from "murmur-audio";
import { tape } from "./tape";

// the lid snapping shut: a firm plastic clack as the halves meet, with the body of the case
// behind it and the catch clicking in right after
export default define({
  name: "shut",
  description: "A handheld's lid snapping shut.",
  duration: seconds(0.5),
  params: {
    seed: param.seed(16),
  },

  render: () => {
    const clack = strike({ frequency: hz(900), material: "wood", hardness: 0.9, ring: 0.5 });
    const crack = noise()
      .through(bandpass(hz(1800), { resonance: 0.9 }))
      .shape(perc({ attack: ms(0.4), decay: ms(14) }))
      .gain(db(-6));
    const body = brown()
      .through(lowpass(hz(350)))
      .shape(perc({ attack: ms(1), decay: ms(90) }))
      .gain(db(2));
    const latch = strike({ frequency: hz(2300), material: "wood", hardness: 1, ring: 0.3 }).gain(db(-8));
    return tape(mix(clack, crack, body, latch.at(ms(22))).gain(db(7)));
  },
});
