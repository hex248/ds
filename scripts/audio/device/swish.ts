import { bandpass, db, define, envelope, hz, ms, param, pink, seconds, sweep } from "murmur-audio";
import { tape } from "./tape";

// a cartridge floating between the shelf and the slot: a faint stir of air, rising and
// falling with the flight (0.9 s, eased at both ends)
export default define({
  name: "swish",
  description: "A faint stir of air as something light floats past.",
  duration: seconds(1),
  params: {
    seed: param.seed(11),
  },

  render: () => {
    const flight = envelope(
      [
        [ms(0), 0],
        [ms(450), 1],
        [ms(900), 0],
      ],
      { curve: "linear" },
    );
    const air = pink()
      .through(bandpass(sweep(hz(400), hz(1100), ms(450)), { resonance: 0.8 }))
      .through(bandpass(sweep(hz(1100), hz(500), ms(900)), { resonance: 0.6 }));
    return tape(air.shape(flight).gain(db(6)));
  },
});
