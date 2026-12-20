import { db, define, hz, mix, ms, param, seconds } from "murmur-audio";
import { plastic } from "./plastic";
import { tape } from "./tape";

// the cartridge let go: the card is pushed in a hair to free it (a small click), then the
// latch springs open with a brighter one
export default define({
  name: "pop",
  description: "A spring-loaded latch releasing a cartridge.",
  duration: seconds(0.25),
  params: {
    seed: param.seed(17),
  },

  render: () => {
    const press = plastic(hz(2400), ms(12)).gain(db(-5));
    const release = plastic(hz(3600), ms(16));
    return tape(mix(press, release.at(ms(45))));
  },
});
