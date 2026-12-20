import { define, hz, ms, param, seconds } from "murmur-audio";
import { plastic } from "./plastic";
import { tape } from "./tape";

// a cartridge on the shelf lifting under the pointer: the faintest, smallest plastic tick
export default define({
  name: "tick",
  description: "A tiny, crisp plastic tick.",
  duration: seconds(0.05),
  params: {
    seed: param.seed(18),
  },

  render: () => tape(plastic(hz(4200), ms(3)), { dry: true }),
});
