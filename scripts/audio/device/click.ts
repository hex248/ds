import { db, define, hz, mix, ms, param, seconds } from "murmur-audio";
import { plastic } from "./plastic";
import { tape } from "./tape";

// the cartridge seating: the latch's spring clicks over the card's notch, and a beat later
// the card clicks home against the back of the slot. a double click, like a real one.
export default define({
  name: "click",
  description: "A cartridge latching into its slot.",
  duration: seconds(0.25),
  params: {
    seed: param.seed(13),
  },

  render: () => {
    const latch = plastic(hz(3200), ms(14));
    const home = plastic(hz(2300), ms(20)).gain(db(-3));
    return tape(mix(latch, home.at(ms(35))));
  },
});
