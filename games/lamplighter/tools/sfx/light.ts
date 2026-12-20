import { bandpass, db, define, envelope, hz, lowpass, mix, ms, param, pink, reverb, seconds, sine, sweep } from "murmur-audio";

// a lantern catching: a soft breath of flame taking hold, and a warm low glow under it
export default define({
  name: "light",
  description: "A lantern's flame catching.",
  duration: seconds(0.6),
  params: {
    seed: param.seed(1),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(40), 1],
        [ms(380), 0],
      ],
      { curve: "linear" },
    );
    const catchFlame = pink()
      .through(bandpass(sweep(hz(500), hz(1600), ms(200)), { resonance: 1.2 }))
      .shape(swell);
    const glow = sine(sweep(hz(150), hz(220), ms(120))).shape(swell).gain(db(-8));
    return mix(catchFlame, glow)
      .through(lowpass(hz(3800)))
      .gain(db(-6))
      .through(reverb({ size: 0.4, decay: seconds(0.5), damping: 0.6, mix: 0.18 }));
  },
});
