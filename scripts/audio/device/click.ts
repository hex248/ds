import { bandpass, db, define, hz, mix, ms, noise, param, perc, seconds, strike } from "murmur-audio";
import { tape } from "./tape";

// the cartridge seating: the latch takes it with a small click, and a moment later the card
// knocks home against the back of the slot
export default define({
  name: "click",
  description: "A cartridge latching into its slot.",
  duration: seconds(0.4),
  params: {
    seed: param.seed(13),
  },

  render: () => {
    const latch = strike({ frequency: hz(2100), material: "wood", hardness: 1, ring: 0.4 });
    const tick = noise()
      .through(bandpass(hz(2600), { resonance: 1.5 }))
      .shape(perc({ attack: ms(0.4), decay: ms(5) }))
      .gain(db(-4));
    const home = strike({ frequency: hz(520), material: "wood", hardness: 0.6, ring: 0.5 }).gain(db(-3));
    return tape(mix(latch, tick, home.at(ms(28))).gain(db(6)));
  },
});
