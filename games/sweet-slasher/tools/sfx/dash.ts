import { bandpass, db, define, envelope, hz, lowpass, ms, param, pink, seconds, sweep } from "murmur-audio";

// a bonbon charging: a short, soft whoosh of air rising past
export default define({
  name: "dash",
  description: "A soft whoosh of a charge.",
  duration: seconds(0.17),
  params: {
    seed: param.seed(10),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(80), 1],
        [ms(150), 0],
      ],
      { curve: "linear" },
    );
    return pink()
      .through(bandpass(sweep(hz(450), hz(1900), ms(160)), { resonance: 1.4 }))
      .through(lowpass(hz(4000)))
      .shape(swell)
      .gain(db(-4));
  },
});
