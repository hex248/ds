import {
  bandpass,
  db,
  define,
  envelope,
  highpass,
  hz,
  lowpass,
  mix,
  ms,
  param,
  pink,
  seconds,
  sweep,
} from "murmur-audio";
import { tape } from "./tape";

// the handheld turning round in the air: a light whoosh that follows the turn (1.1 s, eased),
// quiet at either end and fullest as it sweeps past side-on
export default define({
  name: "spin",
  description: "A light whoosh of something turning over in the air.",
  duration: seconds(1.3),
  params: {
    seed: param.seed(14),
  },

  render: () => {
    const turn = envelope(
      [
        [ms(0), 0],
        [ms(250), 0.3],
        [ms(550), 1],
        [ms(850), 0.35],
        [ms(1100), 0],
      ],
      { curve: "linear" },
    );
    const air = pink()
      .through(bandpass(sweep(hz(350), hz(1400), ms(550)), { resonance: 1.1 }))
      .through(bandpass(sweep(hz(1400), hz(450), ms(1100)), { resonance: 0.7 }));
    const breath = pink()
      .through(highpass(hz(1800)))
      .through(lowpass(hz(3000)))
      .gain(db(-12));
    return tape(mix(air, breath).shape(turn).gain(db(9)));
  },
});
