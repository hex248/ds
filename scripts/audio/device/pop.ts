import { bandpass, db, define, hz, mix, ms, noise, param, perc, seconds, sine, strike, sweep } from "murmur-audio";
import { tape } from "./tape";

// the cartridge let go: the latch springs and pushes the card out a little, a click with a
// short, springy rise under it
export default define({
  name: "pop",
  description: "A spring-loaded latch releasing a cartridge.",
  duration: seconds(0.35),
  params: {
    seed: param.seed(17),
  },

  render: () => {
    const release = strike({ frequency: hz(1700), material: "wood", hardness: 0.9, ring: 0.4 });
    const spring = sine(sweep(hz(300), hz(700), ms(40)))
      .shape(perc({ attack: ms(1), decay: ms(60) }))
      .gain(db(-10));
    const tick = noise()
      .through(bandpass(hz(2400), { resonance: 1.5 }))
      .shape(perc({ attack: ms(0.4), decay: ms(4) }))
      .gain(db(-6));
    return tape(mix(release, spring.at(ms(6)), tick).gain(db(6)));
  },
});
