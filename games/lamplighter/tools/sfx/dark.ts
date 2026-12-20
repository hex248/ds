import { brown, db, define, envelope, hz, lowpass, mix, ms, param, perc, pink, bandpass, reverb, seconds, sine, sweep } from "murmur-audio";

// the oil runs out: the flame is snuffed with a puff, and the dark hums in
export default define({
  name: "dark",
  description: "A flame snuffed, and a low hum.",
  duration: seconds(1.6),
  params: {
    seed: param.seed(5),
  },

  render: () => {
    const puff = pink()
      .through(bandpass(sweep(hz(1500), hz(300), ms(160)), { resonance: 1.5 }))
      .shape(perc({ attack: ms(2), decay: ms(160) }));
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(300), 1],
        [ms(1300), 0],
      ],
      { curve: "linear" },
    );
    const hum = mix(sine(sweep(hz(110), hz(73), ms(1200))), sine(hz(77.8)).gain(db(-4)))
      .shape(swell)
      .gain(db(-2));
    const air = brown().through(lowpass(hz(400))).shape(swell).gain(db(-10));
    return mix(puff, hum, air)
      .gain(db(-8))
      .through(reverb({ size: 0.7, decay: seconds(1), damping: 0.6, mix: 0.25 }));
  },
});
