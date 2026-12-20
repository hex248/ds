import { db, define, hz, param, seconds, strike } from "murmur-audio";
import { tape } from "./tape";

// a cartridge on the shelf lifting under the pointer: the faintest plastic tick
export default define({
  name: "tick",
  description: "A tiny, soft plastic tick.",
  duration: seconds(0.25),
  params: {
    seed: param.seed(18),
  },

  render: () => tape(strike({ frequency: hz(1500), material: "wood", hardness: 0.7, ring: 0.3 }).gain(db(2))),
});
