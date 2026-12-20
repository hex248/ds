import { bandpass, brown, db, define, drift, envelope, hz, mix, ms, noise, param, seconds, strike } from "murmur-audio";
import { tape } from "./tape";

// the lid opening: the hinge turns stiffly through its barrel (0.9 s, eased), then settles
// against its stop with a soft knock
export default define({
  name: "hinge",
  description: "A stiff plastic hinge opening, then settling against its stop.",
  duration: seconds(1.2),
  params: {
    seed: param.seed(15),
  },

  render: () => {
    const swing = envelope(
      [
        [ms(0), 0],
        [ms(200), 0.7],
        [ms(450), 1],
        [ms(800), 0.3],
        [ms(880), 0],
      ],
      { curve: "linear" },
    );
    // a dry, faintly grinding turn: noise through a narrow band that wanders a little
    const grind = noise()
      .through(bandpass(drift(hz(600), hz(900), { period: seconds(0.2) }), { resonance: 6 }))
      .gain(db(-2));
    const body = brown()
      .through(bandpass(hz(300), { resonance: 0.8 }))
      .gain(db(-6));
    const stop = strike({ frequency: hz(380), material: "wood", hardness: 0.5, ring: 0.6 });
    return tape(mix(mix(grind, body).shape(swing).gain(db(4)), stop.at(ms(870)).gain(db(-2))));
  },
});
