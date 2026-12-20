import { bandpass, db, define, hz, mix, ms, noise, param, perc, seconds } from "murmur-audio";
import { plastic } from "./plastic";
import { tape } from "./tape";

// the lid snapping shut: a hard, flat clack as the two halves meet, and the catch clicking
// in right behind it
export default define({
  name: "shut",
  description: "A handheld's lid snapping shut.",
  duration: seconds(0.12),
  params: {
    seed: param.seed(16),
  },

  render: () => {
    const clack = plastic(hz(1600), ms(9));
    // the flat faces meeting: a short burst, with no low thud under it
    const slap = noise()
      .through(bandpass(hz(2200), { resonance: 0.7 }))
      .shape(perc({ attack: ms(0.2), decay: ms(4) }))
      .gain(db(-4));
    const latch = plastic(hz(3400), ms(4)).gain(db(-6));
    return tape(mix(clack, slap, latch.at(ms(18))), { dry: true });
  },
});
