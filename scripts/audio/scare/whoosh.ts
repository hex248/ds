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

// lamplighter's dawn: a wisp flying past the camera. air rushing in as it comes, a breathy peak as it
// passes, and a quick fall away behind. the site plays it at different rates and pans for each wisp.
export default define({
  name: "whoosh",
  description: "A soft, airy pass-by whoosh.",
  duration: seconds(0.9),
  params: {
    seed: param.seed(9),
  },

  render: () => {
    const pass = envelope(
      [
        [ms(0), 0],
        [ms(420), 1],
        [ms(520), 0.7],
        [ms(860), 0],
      ],
      { curve: "linear" },
    );
    // the pitch of the rush climbs as it nears and drops as it goes, like a doppler
    const air = pink()
      .through(bandpass(sweep(hz(500), hz(2600), ms(440)), { resonance: 1.6 }))
      .through(bandpass(sweep(hz(2600), hz(700), ms(860)), { resonance: 0.7 }));
    const breath = pink()
      .through(highpass(hz(3000)))
      .through(lowpass(hz(7000)))
      .gain(db(-14));
    return mix(air, breath).shape(pass).gain(db(13));
  },
});
